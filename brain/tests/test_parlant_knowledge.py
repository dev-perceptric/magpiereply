from types import SimpleNamespace

import parlant.sdk as p
import pytest

from magpie_brain.apps import Connection, ReadOnlyTools
from magpie_brain.customer import Fact, customer_block
from magpie_brain.engine import LINEAR, NO_STRIPE, VERIFY, VERIFY_FAILED, Customer, Message, ReplyRequest
from magpie_brain.knowledge import Hit, format_hits
from magpie_brain.parlant_agents import TeamAgents
from magpie_brain.parlant_knowledge import NO_ARTICLES, RETRIEVER_ID, attach_retriever, magpie_retriever
from magpie_brain.parlant_tools import TURNS, TurnContext
from magpie_brain.stripe import FixtureStripe
from magpie_brain.train import Train
from parlant.core.application import Application
from parlant.core.emissions import EventEmitterFactory
from parlant.core.engines.compass.engine import CompassEngine
from parlant.core.engines.compass.hooks import CompassHooks
from parlant.core.engines.types import Context
from parlant.core.nlp.react import Role
from parlant.core.retrievers import RetrieverRegistry
from parlant.core.sessions import EventKind, EventSource, SessionStore
from parlant.core.tracer import Tracer

from parlant_fakes import ScriptedReact, fake_host, free_port

SESSION = "knowledge-session"
REFUND_HIT = Hit(article_id="12", title="Refunds", url="https://help.example.com/12", text="Refunds take 5 to 10 days.", score=0.9)


class SpyKnowledge:
    """Records each search and answers with the hits it was given."""

    def __init__(self, hits=()) -> None:
        self.hits = list(hits)
        self.searches: list[tuple[str, str]] = []

    async def search(self, team_id, query):
        self.searches.append((team_id, query))
        return list(self.hits)


class FakeLinear(ReadOnlyTools):
    def __init__(self) -> None:
        super().__init__(Connection(provider="linear", url="https://mcp.linear.app/mcp", token="k"))

    async def definitions(self):
        return [
            {
                "name": "linear__search_issues",
                "description": "Linear, read only: Search issues",
                "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}},
            }
        ]


def reply_request(*, team_id="team-a", history=None, verified=True, facts=(), can_verify_email=False, verification=None, train=None):
    return ReplyRequest(
        team_id=team_id,
        customer=Customer(id="9", name="Maya", email="maya@example.com", verified=verified, facts=list(facts)),
        history=history or [Message(role="customer", content="How long do refunds take?")],
        can_verify_email=can_verify_email,
        verification=verification,
        train=train or Train(),
    )


def turn_context(request=None, *, knowledge=None, stripe=None, team_tools=()) -> TurnContext:
    return TurnContext(
        request=request or reply_request(),
        stripe=stripe,
        shopify=None,
        team_tools=list(team_tools),
        knowledge=knowledge,
    )


@pytest.fixture
def turn():
    def register(*args, **kwargs):
        context = turn_context(*args, **kwargs)
        TURNS[SESSION] = context
        return context

    yield register
    TURNS.pop(SESSION, None)


def retriever_context(session_id: str = SESSION):
    """magpie_retriever reads only the session id."""
    return SimpleNamespace(session=SimpleNamespace(id=session_id))


async def retrieve(session_id: str = SESSION) -> p.RetrieverResult | None:
    return await magpie_retriever(retriever_context(session_id))


async def test_retriever_uses_last_two_customer_messages(turn):
    knowledge = SpyKnowledge([REFUND_HIT])
    history = [
        Message(role="customer", content="Hi"),
        Message(role="agent", content="Hello! How can I help?"),
        Message(role="customer", content="I returned my order"),
        Message(role="agent", content="Thanks, I see it."),
        Message(role="customer", content="How long do refunds take?"),
    ]
    context = turn(reply_request(history=history), knowledge=knowledge)

    result = await retrieve()

    assert knowledge.searches == [("team-a", "I returned my order\nHow long do refunds take?")]
    assert context.hits == [REFUND_HIT]
    assert result.data["help_articles"] == format_hits([REFUND_HIT])


async def test_no_hits_says_so(turn):
    context = turn(knowledge=SpyKnowledge([]))

    result = await retrieve()

    assert NO_ARTICLES == "No help article matches this message."
    assert result.data["help_articles"] == NO_ARTICLES
    assert context.hits == []


async def test_turn_without_knowledge_says_no_article_matches(turn):
    turn(knowledge=None)

    result = await retrieve()

    assert result.data["help_articles"] == NO_ARTICLES


async def test_session_without_a_turn_retrieves_nothing():
    assert await retrieve("no-such-session") is None


async def test_signed_in_customer_with_facts_and_stripe(turn):
    facts = [Fact(label="Plan", value="Pro")]
    turn(reply_request(facts=facts), knowledge=SpyKnowledge(), stripe=FixtureStripe.__new__(FixtureStripe))

    data = (await retrieve()).data

    assert data["customer"] == customer_block(facts)
    assert data["signed_in"] == "The customer is signed in."
    # Stripe is connected and the customer is signed in, so there is nothing to note.
    assert "notes" not in data
    assert "handoff_teams" not in data


async def test_notes_match_run_reply(turn):
    turn(reply_request(verified=False, can_verify_email=True), knowledge=SpyKnowledge())

    data = (await retrieve()).data

    assert "customer" not in data
    assert data["signed_in"] == "The customer is not signed in, so their name and email are as they typed them and haven't been checked."
    assert data["notes"] == [NO_STRIPE, VERIFY]


async def test_verify_note_names_the_checked_twin_when_flagged(turn):
    flagged = Train(consequential_tools=["send_verification_code"])
    turn(reply_request(verified=False, can_verify_email=True, train=flagged), knowledge=SpyKnowledge())

    data = (await retrieve()).data

    assert data["notes"] == [NO_STRIPE, VERIFY.replace("send_verification_code", "send_verification_code_checked")]


async def test_failed_code_note(turn):
    turn(reply_request(verified=False, can_verify_email=True, verification="failed"), knowledge=SpyKnowledge())

    data = (await retrieve()).data

    assert data["notes"] == [NO_STRIPE, VERIFY_FAILED]


async def test_linear_note_carries_the_catalog(turn):
    turn(knowledge=SpyKnowledge(), team_tools=[FakeLinear()])

    notes = (await retrieve()).data["notes"]

    assert notes[0] == NO_STRIPE
    assert notes[1] == LINEAR
    assert "call_linear" in notes[2]
    assert "linear__search_issues: Linear, read only: Search issues" in notes[2]
    # The Linear note is said once, not again in front of the catalog.
    assert sum(note.count(LINEAR) for note in notes) == 1


async def test_handoff_teams_are_listed(turn):
    turn(reply_request(train=Train(handoff_teams=["Billing", "Shipping"])), knowledge=SpyKnowledge())

    handoff = (await retrieve()).data["handoff_teams"]

    assert "Billing, Shipping" in handoff
    assert "transfer_to_human" in handoff
    assert "team" in handoff


# Real Parlant turns on fakes: one retriever hook per agent, and each runs only on its own agent's turns.


@pytest.fixture
async def host():
    react = ScriptedReact([])
    host = fake_host(free_port(), react=react)
    await host.start()
    host.react = react
    try:
        yield host
    finally:
        await host.stop()


async def run_turn(host, agent_id: str, text: str):
    container = host.container
    customer = await host.server.create_customer(name="Maya", id=f"customer-{agent_id}-{text[:8]}")
    session = await container[Application].sessions.create(customer_id=customer.id, agent_id=agent_id)
    store = container[SessionStore]
    await store.create_event(
        session_id=session.id,
        source=EventSource.CUSTOMER,
        kind=EventKind.MESSAGE,
        trace_id="history",
        data={"message": text, "participant": {"id": customer.id, "display_name": "Maya"}},
    )
    return session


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


async def run_team_turn(host, agent_id: str, team_id: str, knowledge: SpyKnowledge, text: str):
    session = await run_turn(host, agent_id, text)
    request = reply_request(team_id=team_id, history=[Message(role="customer", content=text)])
    TURNS[session.id] = turn_context(request, knowledge=knowledge)
    try:
        return await process(host, session.id, agent_id)
    finally:
        TURNS.pop(session.id, None)


def retriever_results(host) -> list[str]:
    """The retriever results the model read on the last turn: Parlant hands them over as tool messages."""
    return [
        str(part.content)
        for message in host.react.last_history
        if message.role == Role.TOOL
        for part in message.parts
        if f"built-in:{RETRIEVER_ID}()" in str(part.content)
    ]


async def test_retriever_runs_once_per_turn_with_two_teams(host):
    agents = TeamAgents(host, decorators=[attach_retriever])
    team_a = await agents.agent_for("team-a", Train(name="Ada"), "chat")
    team_b = await agents.agent_for("team-b", Train(name="Bea"), "chat")
    knowledge = SpyKnowledge([REFUND_HIT])

    await run_team_turn(host, team_b.agent_id, "team-b", knowledge, "How long do refunds take?")

    assert knowledge.searches == [("team-b", "How long do refunds take?")]
    [result] = retriever_results(host)
    assert format_hits([REFUND_HIT]) in result

    # A third team built later adds its own hook; earlier ones aren't registered again.
    team_c = await agents.agent_for("team-c", Train(name="Cy"), "chat")
    knowledge.searches.clear()
    await run_team_turn(host, team_a.agent_id, "team-a", knowledge, "Where is my refund?")

    assert knowledge.searches == [("team-a", "Where is my refund?")]
    assert len(retriever_results(host)) == 1
    assert set(host.server._retrievers) == {team_a.agent_id, team_b.agent_id, team_c.agent_id}


async def test_forgotten_agent_leaves_no_retriever_behind(host):
    hooks = host.container[CompassHooks]
    before = (len(hooks.on_preparing), len(hooks.on_generating_messages))
    agents = TeamAgents(host, decorators=[attach_retriever], max_agents=1)
    first = await agents.agent_for("team-a", Train(), "chat")
    second = await agents.agent_for("team-b", Train(), "chat")

    assert set(host.server._retrievers) == {second.agent_id}
    assert (len(hooks.on_preparing), len(hooks.on_generating_messages)) == (before[0] + 1, before[1] + 1)
    owners = {registration.owner.id for registration in host.container[RetrieverRegistry].list()}
    assert first.agent_id not in owners
    assert second.agent_id in owners

    knowledge = SpyKnowledge([REFUND_HIT])
    await run_team_turn(host, second.agent_id, "team-b", knowledge, "Refund please")
    assert knowledge.searches == [("team-b", "Refund please")]
