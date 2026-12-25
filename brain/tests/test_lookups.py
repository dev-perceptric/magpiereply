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
    assert json.loads(seen[0].content) == {"tool": "lookup__loyalty_points_1"}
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
