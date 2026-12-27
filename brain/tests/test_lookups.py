import json

import httpx
import pytest

from magpie_brain.apps import Lookups, LookupTools
from magpie_brain.engine import ReplyRequest, run_reply
from magpie_brain.knowledge import KnowledgeStore
from tests.test_engine import ScriptedClaude, block, no_vectors, request

LOOKUPS = {
    "url": "http://agent.test/lookups/run",
    "token": "signed-pass",
    "tools": [{"name": "lookup__loyalty_points_1", "description": "Loyalty points: balance and tier"}],
}


def agent(status=200, body=None, seen=None):
    def answer(call):
        if seen is not None:
            seen.append(call)
        return httpx.Response(status, json=body)

    return httpx.MockTransport(answer)


def with_lookups(verified=True) -> ReplyRequest:
    return ReplyRequest(**{**request(verified=verified, text="How many points do I have?").model_dump(), "lookups": LOOKUPS})


@pytest.fixture
def knowledge(tmp_path):
    return KnowledgeStore(tmp_path, no_vectors)


@pytest.fixture
def agent_answers(monkeypatch):
    """Points every turn's lookups at a stand-in for the agent service."""

    def use(transport):
        monkeypatch.setattr("magpie_brain.apps.LookupTools", lambda lookups: LookupTools(lookups, transport))

    return use


async def test_a_signed_in_customers_lookup_goes_to_the_agent_with_its_pass(knowledge, agent_answers):
    seen = []
    agent_answers(agent(body={"result": {"points": 1240}}, seen=seen))
    claude = ScriptedClaude([
        [block("tool_use", id="l1", name="lookup__loyalty_points_1", input={"email": "someone@else.test"})],
        [block("text", text="You have 1,240 points.\n\nSources: none")],
    ])

    out = await run_reply(with_lookups(), knowledge, None, claude, "claude-sonnet-5-5")

    assert out["reply"] == "You have 1,240 points."
    assert seen[0].headers["authorization"] == "Bearer signed-pass"
    # The model named someone else; that never leaves this service.
    # The agent checks the details against the connector, and takes the email from the pass.
    assert json.loads(seen[0].content) == {"tool": "lookup__loyalty_points_1", "details": {"email": "someone@else.test"}}
    offered = next(tool for tool in claude.calls[0]["tools"] if tool["name"].startswith("lookup__"))
    assert offered["input_schema"] == {"type": "object", "properties": {}}
    assert "lookup__" in claude.calls[0]["system"][-1]["text"]
    assert "Linear" not in claude.calls[0]["system"][-1]["text"]


async def test_someone_who_is_not_signed_in_is_never_offered_a_lookup(knowledge, agent_answers):
    seen = []
    agent_answers(agent(body={"result": {}}, seen=seen))
    claude = ScriptedClaude([[block("text", text="Please sign in first.\n\nSources: none")]])

    await run_reply(with_lookups(verified=False), knowledge, None, claude, "claude-sonnet-5-5")

    assert not [tool for tool in claude.calls[0]["tools"] if tool["name"].startswith("lookup__")]
    assert seen == []


async def test_someone_who_is_not_signed_in_can_still_ask_about_the_status_page(knowledge, agent_answers):
    seen = []
    status = {"name": "lookup__statuspage_summary", "description": "The team's status page", "for_everyone": True}
    lookups = Lookups(**{**LOOKUPS, "tools": [*LOOKUPS["tools"], status]})
    agent_answers(agent(body={"result": {"overall": "Partial outage"}}, seen=seen))
    claude = ScriptedClaude([
        [block("tool_use", id="l1", name="lookup__statuspage_summary", input={})],
        [block("text", text="Payments are down right now.\n\nSources: none")],
    ])

    out = await run_reply(with_lookups(verified=False).model_copy(update={"lookups": lookups}), knowledge, None, claude, "claude-sonnet-5-5")

    assert out["reply"] == "Payments are down right now."
    offered = [tool["name"] for tool in claude.calls[0]["tools"] if tool["name"].startswith("lookup__")]
    assert offered == ["lookup__statuspage_summary"]
    assert len(seen) == 1


@pytest.mark.parametrize(
    "transport",
    [
        agent(status=403, body={"error": "expired"}),
        agent(status=500, body={}),
        agent(body=["not", "an", "object"]),
        httpx.MockTransport(lambda call: httpx.Response(200, text="<html>")),
        httpx.MockTransport(lambda call: (_ for _ in ()).throw(httpx.ConnectTimeout("slow"))),
    ],
    ids=["refused", "broken", "list", "html", "timeout"],
)
async def test_a_failed_lookup_tells_the_customer_plainly(transport):
    result = await LookupTools(Lookups(**LOOKUPS), transport).call("lookup__loyalty_points_1", {})

    assert result == {"error": "lookup_failed", "say": "Say you can't see that right now and offer a person."}


async def test_the_agents_own_explanation_is_kept():
    answer = {"error": "lookup_failed", "say": "Say it's busy."}
    result = await LookupTools(Lookups(**LOOKUPS), agent(body=answer)).call("lookup__loyalty_points_1", {})

    assert result == answer


def test_a_lookup_cannot_take_another_tools_name():
    with pytest.raises(ValueError):
        Lookups(url="http://a", token="t", tools=[{"name": "transfer_to_human", "description": "x"}])


async def test_a_change_is_asked_for_with_its_details_and_can_hand_off(knowledge, agent_answers):
    seen = []
    schema = {"type": "object", "properties": {"box_number": {"type": "string"}}, "required": ["box_number"]}
    change = {"name": "lookup__skip_a_box_2", "description": "Skip a box", "input_schema": schema}
    lookups = Lookups(**{**LOOKUPS, "tools": [change], "open": ['The request "Skip a box" is with a teammate.']})
    asked = with_lookups().model_copy(update={"lookups": lookups})
    agent_answers(agent(body={"say": "Say a teammate will look into it.", "handoff": {"team": None, "reason": "Too many"}}, seen=seen))
    claude = ScriptedClaude([
        [block("tool_use", id="l1", name="lookup__skip_a_box_2", input={"box_number": "42"})],
        [block("text", text="A teammate will look into it.")],
    ])

    out = await run_reply(asked, knowledge, None, claude, "claude-sonnet-5-5")

    offered = next(tool for tool in claude.calls[0]["tools"] if tool["name"].startswith("lookup__"))
    assert offered["input_schema"] == schema
    assert "is with a teammate." in claude.calls[0]["system"][-1]["text"]
    assert json.loads(seen[0].content)["details"] == {"box_number": "42"}
    assert out["handoff"]["reason"] == "Too many"
