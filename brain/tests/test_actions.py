"""Refunds the agent decides on: both engines call it back, and say what it says."""

import json
from pathlib import Path

import httpx
import pytest

from magpie_brain.apps import Actions, call_action
from magpie_brain.engine import (
    CONFIRM_REFUND_TOOL,
    Customer,
    Message,
    ReplyRequest,
    ToolLog,
    can_answer_refund,
    reply_notes,
    run_tool_call,
)
from magpie_brain.stripe import FixtureStripe

FIXTURE = Path(__file__).resolve().parent.parent / "trial" / "stripe_fixture.json"


def request(*, verified=True, preview=False, can_answer=True, actions=True):
    return ReplyRequest(
        team_id="1",
        customer=Customer(id="9", email="maya.chen@example.com", verified=verified),
        history=[Message(role="customer", content="I was charged twice")],
        preview=preview,
        actions=Actions(url="http://agent.test/actions", token="pass", can_answer=can_answer, open=["Ask about the $34.00 charge."]) if actions else None,
    )


@pytest.fixture
def agent(monkeypatch):
    """The agent's answers, and the calls it got."""
    calls = []
    answers = {"propose": {"say": "Ask.", "action": {"id": 1}}, "answer": {"say": "A teammate reviews it.", "action": {"id": 1}}}

    def handle(sent):
        path = sent.url.path.rsplit("/", 1)[-1]
        calls.append((path, sent.headers["authorization"], json.loads(sent.content)))
        return httpx.Response(200, json=answers[path])

    async def call(actions, name, arguments):
        return await call_action(actions, name, arguments, transport=httpx.MockTransport(handle))

    monkeypatch.setattr("magpie_brain.engine.call_action", call)
    return calls, answers


async def run(name, arguments, req):
    log = ToolLog()
    output = await run_tool_call(name, arguments, req, FixtureStripe(FIXTURE), None, [], log)
    return output, log


async def test_the_agent_decides_a_refund_and_nothing_is_left_as_a_proposal(agent):
    calls, _ = agent
    output, log = await run("propose_refund", {"charge_id": "pi_trial_maya_2"}, request())
    assert calls == [("propose", "Bearer pass", {"charge_id": "pi_trial_maya_2"})]
    assert output["say"] == "Ask."
    assert log.proposals == []


async def test_a_hand_off_from_the_agent_hands_the_conversation_off(agent):
    agent[1]["propose"] = {"say": "Say a teammate handles this one.", "handoff": {"team": "Billing", "reason": "Disputed."}}
    _, log = await run("propose_refund", {"charge_id": "pi_trial_maya_2"}, request())
    assert log.handoff == {"team": "Billing", "reason": "Disputed."}


async def test_the_customers_answer_reaches_the_agent_only_when_something_was_asked(agent):
    calls, _ = agent
    await run("confirm_refund", {"answer": "Yes"}, request())
    assert calls == [("answer", "Bearer pass", {"answer": "yes"})]
    for req in (request(can_answer=False), request(verified=False), request(preview=True), request(actions=False)):
        output, _ = await run("confirm_refund", {"answer": "yes"}, req)
        assert output["error"] == "nothing_asked"
        assert not can_answer_refund(req)
    assert len(calls) == 1


async def test_a_preview_and_a_team_without_refunds_only_describe_one(agent):
    calls, _ = agent
    preview, _ = await run("propose_refund", {"charge_id": "pi_trial_maya_2"}, request(preview=True))
    assert preview["would"] == {"charge_id": "pi_trial_maya_2", "amount": "34.00 USD"}
    today, log = await run("propose_refund", {"charge_id": "pi_trial_maya_2"}, request(actions=False))
    assert today["say"] == "Ask the customer to confirm the refund."
    assert log.proposals[0]["approval"] == "customer_confirms"
    assert calls == []


@pytest.mark.parametrize("respond", [lambda _: httpx.Response(401, json={"error": "unauthorized"}), lambda _: httpx.Response(200, text="<html>")])
async def test_an_agent_that_does_not_answer_promises_nothing(respond):
    output = await call_action(request().actions, "propose_refund", {"charge_id": "pi_1"}, transport=httpx.MockTransport(respond))
    assert output["error"] == "action_failed"


def test_open_refunds_are_in_the_notes():
    assert "Refunds in this conversation:\n- Ask about the $34.00 charge." in reply_notes(request(), FixtureStripe(FIXTURE), [])
    assert CONFIRM_REFUND_TOOL["input_schema"]["properties"]["answer"]["enum"] == ["yes", "no"]
