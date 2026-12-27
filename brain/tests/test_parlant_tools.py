import json
from pathlib import Path

import parlant.sdk as p
import pytest

from magpie_brain.apps import Connection, Lookups, LookupTools, ReadOnlyTools
from magpie_brain.engine import Customer, Message, ReplyRequest, _run_tool
from magpie_brain.parlant_agents import TeamAgents
from magpie_brain.parlant_tools import (
    CHECKED_SUFFIX,
    CHECKED_TOOLS,
    PLAIN_TOOLS,
    TURNS,
    TurnContext,
    attach_tools,
    call_linear,
    call_lookup,
    linear_tool_list,
    lookup_list,
    list_recent_charges,
    propose_refund,
    send_verification_code,
    shopify_orders,
    start_procedure,
    transfer_to_human,
)
from magpie_brain.shopify import Order
from magpie_brain.stripe import FixtureStripe
from magpie_brain.train import HandoffKind, ProcedureModel, ProcedureStep, Train, procedure_steps
from parlant.core.application import Application
from parlant.core.emissions import EventEmitterFactory
from parlant.core.engines.compass.engine import CompassEngine
from parlant.core.engines.types import Context
from parlant.core.groups import GroupIds
from parlant.core.rule_tool_associations import RuleToolAssociationStore
from parlant.core.rules import RuleStore
from parlant.core.sessions import EventKind, EventSource, SessionStore
from parlant.core.tracer import Tracer
from parlant.sdk import _CachedIndexer

from parlant_fakes import ScriptedReact, fake_host, free_port

FIXTURE = Path(__file__).resolve().parent.parent / "trial" / "stripe_fixture.json"
MAYA = "maya.chen@example.com"
SESSION = "session-under-test"

REFUND_PROCEDURE = ProcedureModel(
    id="refund",
    title="Refund a damaged order",
    when="The item arrived broken.",
    steps=[ProcedureStep(id="1", kind="instruction", text="Ask for a photo.")],
)


class SpyStripe(FixtureStripe):
    def __init__(self) -> None:
        super().__init__(FIXTURE)
        self.asked: list[str] = []

    async def charges_for(self, email):
        self.asked.append(email)
        return await super().charges_for(email)


class SpyShopify:
    def __init__(self) -> None:
        self.asked: list[str] = []

    async def orders_for(self, email):
        self.asked.append(email)
        return [Order(name="#1001", created_at="2026-12-01T10:00:00Z", financial_status="PAID", fulfillment_status="FULFILLED", total="20.00 USD", items=(), tracking=())]


def reply_request(*, verified=True, email=MAYA, preview=False, can_verify_email=False, train=None, connections=()):
    return ReplyRequest(
        team_id="team-a",
        customer=Customer(id="9", name="Maya", email=email, verified=verified),
        history=[Message(role="customer", content="I was charged twice")],
        preview=preview,
        can_verify_email=can_verify_email,
        train=train or Train(),
        connections=list(connections),
    )


@pytest.fixture
def turn():
    """Registers a turn under SESSION; tests replace its fields as they need."""

    def register(request=None, *, stripe=None, shopify=None, team_tools=()):
        context = TurnContext(
            request=request or reply_request(),
            stripe=stripe,
            shopify=shopify,
            team_tools=list(team_tools),
        )
        TURNS[SESSION] = context
        return context

    yield register
    TURNS.pop(SESSION, None)


def tool_context(session_id: str = SESSION) -> p.ToolContext:
    return p.ToolContext(agent_id="agent", session_id=session_id, customer_id="customer")


async def call(tool, *args, session_id: str = SESSION, **kwargs) -> p.ToolResult:
    return await tool.function(tool_context(session_id), *args, **kwargs)


async def test_unverified_customer_gets_no_charges(turn):
    stripe = SpyStripe()
    context = turn(reply_request(verified=False), stripe=stripe)

    listed = await call(list_recent_charges)
    refund = await call(propose_refund, charge_id="pi_trial_maya_2")

    assert listed.data["error"] == "not_verified"
    assert listed.data["say"] == "Ask the customer to sign in first."
    assert refund.data["error"] == "not_verified"
    assert stripe.asked == []
    assert [used["refused"] for used in context.tools_used] == ["not_verified", "not_verified"]
    assert context.proposals == []


async def test_verified_customer_sees_their_charges(turn):
    stripe = SpyStripe()
    context = turn(stripe=stripe)

    listed = await call(list_recent_charges)

    assert stripe.asked == [MAYA]
    assert listed.data["duplicates"][0]["duplicate"] == "pi_trial_maya_2"
    assert not listed.control
    assert context.outputs == [{"tool": "list_recent_charges", "output": listed.data}]


async def test_no_stripe_refuses_like_today(turn):
    turn(stripe=None)

    listed = await call(list_recent_charges)

    assert listed.data["error"] == "not_connected"


async def test_model_email_is_ignored_for_shopify(turn):
    shopify = SpyShopify()
    turn(stripe=None, shopify=shopify)

    # The tool takes no email: the model can't name another customer.
    assert shopify_orders.tool.parameters == {}
    result = await call(shopify_orders)

    assert shopify.asked == [MAYA]
    assert result.data["orders"][0]["name"] == "#1001"


async def test_unverified_customer_gets_no_orders(turn):
    shopify = SpyShopify()
    turn(reply_request(verified=False), shopify=shopify)

    result = await call(shopify_orders)

    assert result.data["error"] == "not_verified"
    assert shopify.asked == []


def test_turn_context_for_request_locks_shopify_to_verified_customers():
    shopify = Connection(provider="shopify", url="https://shop.example.com", token="k")
    verified = TurnContext.for_request(reply_request(connections=[shopify]), None)
    unverified = TurnContext.for_request(reply_request(verified=False, connections=[shopify]), None)
    default = TurnContext.for_request(reply_request(), SpyStripe())

    assert verified.shopify is not None
    assert unverified.shopify is None
    assert default.stripe is not None
    assert verified.team_tools == []


async def test_duplicate_refund_proposal_matches_today(turn):
    stripe = SpyStripe()
    context = turn(stripe=stripe)
    request = context.request

    result = await call(propose_refund, charge_id="pi_trial_maya_2")
    today = await _run_tool("propose_refund", {"charge_id": "pi_trial_maya_2"}, request.customer, stripe, None)

    assert result.data == today
    assert context.proposals == [today["proposal"]]
    assert context.tools_used == [{"name": "propose_refund", "arguments": {"charge_id": "pi_trial_maya_2"}, "refused": None}]


async def test_refund_for_a_charge_that_is_not_a_duplicate_is_refused(turn):
    context = turn(stripe=SpyStripe())

    result = await call(propose_refund, charge_id="pi_trial_maya_0")

    assert result.data["error"] == "not_a_duplicate"
    assert context.proposals == []


async def test_preview_describes_refund(turn):
    context = turn(reply_request(preview=True), stripe=SpyStripe())

    result = await call(propose_refund, charge_id="pi_trial_maya_2")

    assert result.data == {"ok": True, "preview": True, "would": {"charge_id": "pi_trial_maya_2", "amount": "34.00 USD"}}
    assert context.proposals == []
    assert context.tools_used[0]["preview"] is True
    assert context.tools_used[0]["would"] == {"charge_id": "pi_trial_maya_2", "amount": "34.00 USD"}


async def test_handoff_sets_manual_mode_and_first_handoff_stands(turn):
    context = turn()

    first = await call(transfer_to_human, reason="chargeback", team="Billing", kind=HandoffKind.UPSET_OR_LEGAL)
    second = await call(transfer_to_human, reason="wants a manager")

    assert first.data == {"handoff": {"team": "Billing", "reason": "chargeback", "kind": "upset_or_legal"}}
    assert first.control == {"mode": "manual"}
    assert second.control == {"mode": "manual"}
    assert context.handoff == {"team": "Billing", "reason": "chargeback", "kind": "upset_or_legal"}
    assert [used["arguments"] for used in context.tools_used] == [
        {"reason": "chargeback", "team": "Billing", "kind": "upset_or_legal"},
        {"reason": "wants a manager"},
    ]


async def test_handoff_to_a_team_the_train_does_not_list_is_refused(turn):
    context = turn(reply_request(train=Train(handoff_teams=["Billing", "Shipping"])))

    wrong = await call(transfer_to_human, reason="chargeback", team="Sales")
    missing = await call(transfer_to_human, reason="chargeback")
    right = await call(transfer_to_human, reason="chargeback", team="Billing")

    for refused in (wrong, missing):
        assert refused.data["error"] == "unknown_team"
        assert "Billing, Shipping" in refused.data["say"]
        assert not refused.control
    assert right.control == {"mode": "manual"}
    assert context.handoff == {"team": "Billing", "reason": "chargeback"}
    assert [used["refused"] for used in context.tools_used] == ["unknown_team", "unknown_team", None]


async def test_start_procedure_records_first_procedure(turn):
    other = REFUND_PROCEDURE.model_copy(update={"id": "late", "title": "Late order"})
    context = turn(reply_request(train=Train(procedures=[REFUND_PROCEDURE, other])))

    unknown = await call(start_procedure, procedure_id="nope")
    first = await call(start_procedure, procedure_id="refund")
    await call(start_procedure, procedure_id="late")

    assert unknown.data == {"error": "There is no procedure with that id."}
    assert first.data == {"steps": procedure_steps(REFUND_PROCEDURE)}
    assert context.procedure == {"id": "refund", "title": "Refund a damaged order"}


async def test_verification_code_is_sent_only_when_allowed(turn):
    allowed = turn(reply_request(verified=False, can_verify_email=True))
    sent = await call(send_verification_code, email="maya@example.com")
    assert sent.data["verification_email"] == "maya@example.com"
    assert allowed.verification_email == "maya@example.com"

    no_email = turn(reply_request(verified=False, can_verify_email=False))
    refused = await call(send_verification_code, email="maya@example.com")
    assert refused.data["error"] == "not_available"
    assert no_email.verification_email is None

    signed_in = turn(reply_request(verified=True, can_verify_email=True))
    refused = await call(send_verification_code, email="someone@example.com")
    assert refused.data["error"] == "already_verified"
    assert signed_in.verification_email is None


async def test_preview_describes_verification_code(turn):
    context = turn(reply_request(verified=False, can_verify_email=True, preview=True))

    result = await call(send_verification_code, email="maya@example.com")

    assert result.data["would"] == {"email": "maya@example.com"}
    assert context.verification_email is None


class FakeLinear(ReadOnlyTools):
    def __init__(self) -> None:
        super().__init__(Connection(provider="linear", url="https://mcp.linear.app/mcp", token="k"))
        self.called: list[tuple[str, dict]] = []

    async def definitions(self):
        return [
            {
                "name": "linear__search_issues",
                "description": "Linear, read only: Search issues",
                "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}},
            }
        ]

    async def call(self, name, arguments):
        self.called.append((name, arguments))
        return await super().call(name, arguments) if name != "linear__search_issues" else {"result": "ENG-12 fixed"}


async def test_linear_refuses_unknown_tool_name(turn):
    linear = FakeLinear()
    stripe = SpyStripe()
    context = turn(stripe=stripe, team_tools=[linear])

    unknown = await call(call_linear, name="linear__create_issue", arguments='{"title": "x"}')
    # A name Linear doesn't own never reaches Magpie's other tools.
    stripe_name = await call(call_linear, name="list_recent_charges", arguments="{}")
    found = await call(call_linear, name="linear__search_issues", arguments='{"query": "login loop"}')

    assert unknown.data["error"] == "not_allowed"
    assert stripe_name.data["error"] == "not_allowed"
    assert stripe.asked == []
    assert found.data == {"result": "ENG-12 fixed"}
    assert linear.called == [("linear__create_issue", {"title": "x"}), ("linear__search_issues", {"query": "login loop"})]
    assert [used["name"] for used in context.tools_used] == [
        "linear__create_issue",
        "list_recent_charges",
        "linear__search_issues",
    ]


async def test_linear_without_a_connection_is_refused(turn):
    turn()

    result = await call(call_linear, name="linear__search_issues", arguments="{}")

    assert result.data["error"] == "not_allowed"


async def test_linear_arguments_must_be_an_object(turn):
    linear = FakeLinear()
    turn(team_tools=[linear])

    broken = await call(call_linear, name="linear__search_issues", arguments="[1, 2]")
    python_repr = await call(call_linear, name="linear__search_issues", arguments="{'query': 'login'}")

    assert broken.data["error"] == "bad_arguments"
    assert python_repr.data == {"result": "ENG-12 fixed"}
    assert linear.called == [("linear__search_issues", {"query": "login"})]


class FakeLookups(LookupTools):
    def __init__(self) -> None:
        super().__init__(Lookups(url="http://agent.test", token="pass", tools=[{"name": "lookup__points_1", "description": "Loyalty points"}]))
        self.called: list[str] = []

    async def call(self, name, arguments):
        self.called.append((name, arguments))
        return {"result": {"points": 1240}}


async def test_a_lookup_runs_only_through_its_own_tool(turn):
    lookups = FakeLookups()
    stripe = SpyStripe()
    context = turn(stripe=stripe, team_tools=[FakeLinear(), lookups])

    assert (await call(call_lookup, name="lookup__points_1")).data == {"result": {"points": 1240}}
    assert (await call(call_linear, name="lookup__points_1", arguments="{}")).data["error"] == "not_allowed"
    assert (await call(call_lookup, name="linear__search_issues")).data["error"] == "not_allowed"
    assert (await call(call_lookup, name="list_recent_charges")).data["error"] == "not_allowed"
    assert (await call(call_lookup, name="lookup__points_1", details="[1]")).data["error"] == "bad_arguments"
    await call(call_lookup, name="lookup__points_1", details='{"card": "7"}')
    assert lookups.called == [("lookup__points_1", {}), ("lookup__points_1", {"card": "7"})]
    assert stripe.asked == []
    assert context.tools_used[0]["name"] == "lookup__points_1"


async def test_lookups_are_listed_apart_from_linear(turn):
    context = turn(team_tools=[FakeLinear(), FakeLookups()])

    assert "lookup__points_1: Loyalty points" in await lookup_list(context)
    assert "lookup__" not in await linear_tool_list(context)
    assert await lookup_list(turn(team_tools=[FakeLinear()])) == ""


async def test_linear_tool_list_lists_the_teams_tools(turn):
    assert await linear_tool_list(turn()) == ""

    catalog = await linear_tool_list(turn(team_tools=[FakeLinear()]))

    assert "call_linear" in catalog
    assert "linear__search_issues: Linear, read only: Search issues" in catalog
    assert '"query"' in catalog


async def test_linear_tool_list_names_the_checked_twin_when_call_linear_is_flagged(turn):
    flagged = reply_request(train=Train(consequential_tools=["call_linear"]))
    catalog = await linear_tool_list(turn(flagged, team_tools=[FakeLinear()]))

    assert catalog.startswith("Run one of these with call_linear_checked,")


def test_tool_descriptions_name_no_other_tool():
    """A flagged tool is offered under another name, and a description can't know which one the team sees."""
    for name, entry in PLAIN_TOOLS.items():
        description = entry.tool.description
        assert not [other for other in PLAIN_TOOLS if other != name and other in description], name


async def test_a_session_without_a_turn_gets_an_error():
    for tool, arguments in (
        (list_recent_charges, {}),
        (propose_refund, {"charge_id": "pi_trial_maya_2"}),
        (shopify_orders, {}),
        (send_verification_code, {"email": "maya@example.com"}),
        (transfer_to_human, {"reason": "x"}),
        (start_procedure, {"procedure_id": "refund"}),
        (call_linear, {"name": "linear__search_issues", "arguments": "{}"}),
    ):
        result = await call(tool, session_id="no-such-session", **arguments)
        assert result.data["error"] == "no_turn"
        assert not result.control


# A real Parlant turn on fakes: the plugin server calls the tools over loopback HTTP and they find the turn by the
# session id Parlant hands them.


@pytest.fixture
async def scripted_host(monkeypatch):
    react = ScriptedReact(
        [
            ("list_recent_charges", {}),
            ("transfer_to_human", {"reason": "chargeback", "team": "Billing"}),
        ]
    )
    host = fake_host(free_port(), react=react)
    await host.start()
    host.react = react

    # Procedure policies are indexed by the small model; answer offline instead.
    async def fake_index_rule(entity_id, g, title=None, agent_id=None, *args, **kwargs):
        return _CachedIndexer.RuleIndexingResult(
            references_other_policies=False, signals=[], anti_signals=[], title=None
        )

    monkeypatch.setattr(host.server._cached_indexer, "index_rule", fake_index_rule)
    try:
        yield host
    finally:
        await host.stop()


async def run_turn(host, agent_id: str, text: str):
    container = host.container
    customer = await host.server.create_customer(name="Maya", id="customer-maya")
    session = await container[Application].sessions.create(customer_id=customer.id, agent_id=agent_id)
    store = container[SessionStore]
    await store.create_event(
        session_id=session.id,
        source=EventSource.CUSTOMER,
        kind=EventKind.MESSAGE,
        trace_id="history",
        data={"message": text, "participant": {"id": customer.id, "display_name": "Maya"}},
    )
    return session, store


async def process(host, session_id: str, agent_id: str):
    container = host.container
    tracer = container[Tracer]
    p.Server._current_server_var.set(host.server)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        emitter = await container[EventEmitterFactory].create_event_emitter(
            emitting_agent_id=agent_id, session_id=session_id
        )
        await container[CompassEngine].process(Context(session_id=session_id, agent_id=agent_id), event_emitter=emitter)
    return await container[SessionStore].list_events(session_id=session_id, trace_id=trace_id)


async def test_tools_run_inside_a_parlant_turn(scripted_host):
    host = scripted_host
    agents = TeamAgents(host, decorators=[attach_tools])
    train = Train(handoff_teams=["Billing"])
    handle = await agents.agent_for("team-a", train, "chat")
    session, store = await run_turn(host, handle.agent_id, "I was charged twice, I'll file a chargeback")
    stripe = SpyStripe()
    context = TurnContext(request=reply_request(train=train), stripe=stripe, shopify=None, team_tools=[])
    TURNS[session.id] = context
    try:
        events = await process(host, session.id, handle.agent_id)
    finally:
        TURNS.pop(session.id, None)

    assert stripe.asked == [MAYA]
    assert [used["name"] for used in context.tools_used] == ["list_recent_charges", "transfer_to_human"]
    assert context.handoff == {"team": "Billing", "reason": "chargeback"}
    calls = [call for event in events if event.kind == EventKind.TOOL for call in event.data["tool_calls"]]
    results = {call["tool_id"].split(":")[-1]: call["result"] for call in calls}
    assert results["list_recent_charges"]["data"]["duplicates"][0]["duplicate"] == "pi_trial_maya_2"
    assert results["transfer_to_human"]["control"]["mode"] == "manual"
    replies = [event for event in events if event.kind == EventKind.MESSAGE and event.source == EventSource.AI_AGENT]
    assert replies and "pi_trial_maya_2" in replies[-1].data["message"]
    # start_procedure is only offered to teams with procedures.
    assert "start_procedure" not in host.react.offered[0]
    assert "call_linear" in host.react.offered[0]


async def test_a_parlant_turn_without_a_turn_context_gets_an_error(scripted_host):
    host = scripted_host
    host.react.calls = [("list_recent_charges", {})]
    agents = TeamAgents(host, decorators=[attach_tools])
    handle = await agents.agent_for("team-a", Train(), "chat")
    session, _ = await run_turn(host, handle.agent_id, "I was charged twice")

    events = await process(host, session.id, handle.agent_id)

    calls = [call for event in events if event.kind == EventKind.TOOL for call in event.data["tool_calls"]]
    assert calls[0]["result"]["data"]["error"] == "no_turn"


async def test_attach_tools_adds_one_always_on_observation(scripted_host):
    host = scripted_host
    agents = TeamAgents(host, decorators=[attach_tools])
    plain = await agents.agent_for("team-a", Train(), "chat")
    with_procedures = await agents.agent_for("team-b", Train(procedures=[REFUND_PROCEDURE]), "chat")

    associations = await host.container[RuleToolAssociationStore].list_associations()

    async def tools_of(agent_id):
        rules = {rule.id for rule in await host.container[RuleStore].list_rules(groups=[GroupIds.for_agent_id(agent_id)])}
        linked = [association for association in associations if association.rule_id in rules]
        assert len({association.rule_id for association in linked}) == 1
        return sorted(association.tool_id.tool_name for association in linked)

    base = ["call_linear", "call_lookup", "confirm_refund", "list_recent_charges", "propose_refund_checked", "send_verification_code", "shopify_orders", "stripe_billing", "transfer_to_human"]
    assert await tools_of(plain.agent_id) == base
    assert await tools_of(with_procedures.agent_id) == sorted([*base, "start_procedure"])


@pytest.mark.parametrize("text", ["[" * 100_000, '{"a": "' + "x" * 25_000 + '"}', "(" * 5000])
async def test_linear_arguments_that_are_too_deep_or_too_long_are_refused(turn, text):
    linear = FakeLinear()
    turn(team_tools=[linear])

    result = await call(call_linear, name="linear__search_issues", arguments=text)

    assert result.data["error"] == "bad_arguments"
    assert linear.called == []


async def test_a_caller_cannot_change_the_shared_refusal_dicts(turn):
    from magpie_brain.parlant_tools import NOT_ALLOWED

    turn()
    result = await call(call_linear, name="linear__search_issues", arguments="{}")
    result.data["say"] = "changed"

    assert NOT_ALLOWED["say"] == "That tool isn't available."


async def test_flagged_tool_gets_checked_twin(scripted_host):
    host = scripted_host
    agents = TeamAgents(host, decorators=[attach_tools])
    handle = await agents.agent_for("team-a", Train(consequential_tools=["shopify_orders"]), "chat")

    associations = await host.container[RuleToolAssociationStore].list_associations()
    rules = {rule.id for rule in await host.container[RuleStore].list_rules(groups=[GroupIds.for_agent_id(handle.agent_id)])}
    names = sorted(a.tool_id.tool_name for a in associations if a.rule_id in rules)

    assert "shopify_orders_checked" in names
    assert "propose_refund" in names
    assert "shopify_orders" not in names
    assert "propose_refund_checked" not in names


def test_checked_twins_are_consequential():
    assert CHECKED_SUFFIX == "_checked"
    assert "transfer_to_human" not in CHECKED_TOOLS
    assert set(CHECKED_TOOLS) == set(PLAIN_TOOLS) - {"transfer_to_human", "call_lookup"}
    assert all(entry.tool.consequential is True for entry in CHECKED_TOOLS.values())
    assert all(entry.tool.consequential is False for entry in PLAIN_TOOLS.values())
    assert all(entry.tool.name == name + CHECKED_SUFFIX for name, entry in CHECKED_TOOLS.items())


async def test_twin_records_magpie_name(turn):
    context = turn(stripe=SpyStripe())

    await call(CHECKED_TOOLS["propose_refund"], charge_id="pi_trial_maya_2")

    assert [used["name"] for used in context.tools_used] == ["propose_refund"]


async def test_transfer_to_human_stays_plain_even_if_flagged(scripted_host):
    host = scripted_host
    agents = TeamAgents(host, decorators=[attach_tools])
    handle = await agents.agent_for("team-a", Train(consequential_tools=["transfer_to_human"]), "chat")

    associations = await host.container[RuleToolAssociationStore].list_associations()
    rules = {rule.id for rule in await host.container[RuleStore].list_rules(groups=[GroupIds.for_agent_id(handle.agent_id)])}
    names = sorted(a.tool_id.tool_name for a in associations if a.rule_id in rules)

    assert "transfer_to_human" in names
    assert "transfer_to_human_checked" not in names
