"""/magpie/reply on Parlant (ENGINE=parlant): one engine turn in a fresh Parlant session, mapped back to the response
run_reply returns.

Each call masks the history, finds (or builds) the team's agent, writes the conversation into a new session, registers
the turn's TurnContext so the tools and the help-article retriever can find it, runs one Compass turn and reads the
reply back. Our own fact check (review_reply) then runs once, as in run_reply. The session and the TurnContext are
removed when the call ends, whatever happened.
"""

from __future__ import annotations

import logging
import time
from contextlib import asynccontextmanager
from decimal import Decimal
from types import SimpleNamespace
from typing import Any, AsyncIterator

import anthropic
import parlant.sdk as p
from fastapi import HTTPException
from parlant.core.customers import CustomerId
from parlant.core.emissions import EventEmitterFactory
from parlant.core.engines.compass.engine import CompassEngine
# Where the matcher keeps the rules it admitted to the session (private in Parlant, so read in one place).
from parlant.core.engines.compass.matcher import _DISCOVERED_RULE_IDS_PATH as DISCOVERED_RULE_IDS_PATH
from parlant.core.engines.types import Context
from parlant.core.nlp.common import UsageInfo
from parlant.core import metadata as metadata_utils
from parlant.core.sessions import Event, EventKind, EventSource, Session, SessionStore
from parlant.core.tracer import Tracer

from .config import Config
from .engine import PRICES, Message, ModelUsage, ReplyRequest, cost_of, mask_history, review_reply, split_sources
from .knowledge import KnowledgeStore
from .parlant_agents import TeamAgents
from .parlant_host import ParlantHost, production_host
from .parlant_knowledge import attach_retriever
from .parlant_tools import TURNS, TurnContext, attach_tools
from .parlant_trace import matched_rules
from .safety import Mask
from .stripe import StripeBackend
from .train import NEEDS_HUMAN

logger = logging.getLogger(__name__)

HISTORY_TRACE = "history"
# The model knows the customer only through the facts the retriever hands it, as in run_reply.
CUSTOMER_NAME = "Customer"
AGENT_NAME = "Agent"

_warned_models: set[str] = set()


class EngineTurnFailed(Exception):
    """Parlant ended the turn with an error instead of a reply."""


class ParlantEngine:
    """The brain's Parlant server and its team agents, started and stopped with the brain."""

    def __init__(self, host: ParlantHost) -> None:
        self.host = host
        self.agents = TeamAgents(host, decorators=[attach_tools, attach_retriever])

    @classmethod
    def for_config(cls, config: Config) -> ParlantEngine:
        return cls(production_host(config))

    @asynccontextmanager
    async def running(self, api: Any) -> AsyncIterator[None]:
        """A FastAPI lifespan."""
        await self.host.start()
        try:
            yield
        finally:
            await self.host.stop()

    async def reply(
        self,
        request: ReplyRequest,
        knowledge: KnowledgeStore,
        stripe: StripeBackend | None,
        claude: anthropic.AsyncAnthropic,
        review_model: str | None,
        mask: Mask | None,
    ) -> dict[str, Any]:
        return await run_parlant_reply(request, self.host, self.agents, knowledge, stripe, claude, review_model, mask)


async def run_parlant_reply(
    request: ReplyRequest,
    host: ParlantHost,
    agents: TeamAgents,
    knowledge: KnowledgeStore,
    stripe: StripeBackend | None,
    claude: anthropic.AsyncAnthropic,
    review_model: str | None,
    mask: Mask | None,
) -> dict[str, Any]:
    started = time.monotonic()
    request, masked = await mask_history(request, mask)
    turn = TurnContext.for_request(request, stripe, knowledge=knowledge)
    try:
        replies, usage, labels, matched = await _engine_turn(request, host, agents, turn)
    except Exception as error:
        logger.exception("Parlant turn failed for team %s", request.team_id)
        raise HTTPException(status_code=502, detail="brain_engine_failed") from error

    cost = Decimal("0")
    tokens = {"input_tokens": 0, "cached_input_tokens": 0, "output_tokens": 0}
    by_model = ModelUsage()
    for key, info in usage:
        cost += _parlant_cost(key, info)
        _add_tokens(tokens, _anthropic_usage(info))
        by_model.add(_price_name(key) or key.split(":", 1)[-1], _anthropic_usage(info), _parlant_cost(key, info))

    reply, sources, guidance = split_sources("\n\n".join(replies), turn.hits, request.train.guidance)
    check: dict[str, Any] | None = None
    handoff_note: str | None = None
    guard: dict[str, bool] | None = None
    if review_model and (reply or turn.handoff):
        asked = [message.content for message in request.history if message.role == "customer"]
        check, handoff_note, attack, review_usage = await review_reply(
            claude,
            review_model,
            reply=reply or None,
            hits=turn.hits,
            tool_outputs=turn.outputs,
            asked=asked,
            handoff=turn.handoff,
        )
        guard = {"flagged": attack}
        cost += cost_of(review_model, review_usage)
        _add_tokens(tokens, review_usage)
        by_model.add(review_model, review_usage, cost_of(review_model, review_usage))
        if not reply:
            check = None

    return {
        "reply": reply or None,
        "sources": sources,
        "guidance": guidance,
        "check": check,
        "handoff_note": handoff_note,
        "guard": guard,
        "masked_messages": masked,
        "tools": turn.tools_used,
        "proposals": turn.proposals,
        "handoff": turn.handoff,
        "labels": sorted(labels | ({NEEDS_HUMAN} if turn.handoff else set())),
        "procedure": turn.procedure,
        "verification_email": turn.verification_email,
        "seconds": round(time.monotonic() - started, 2),
        "cost_usd": f"{cost:.5f}",
        "tokens": tokens,
        "matched": matched,
        "tool_results": turn.results(),
        "usage": by_model.entries(),
        "stopped": None,
    }


def _admitted_rule_ids(session_metadata) -> set[str]:
    """The rules Parlant kept in the session's discovered set after relationships (exclusions, unmet dependencies)
    were applied. The matcher writes it under compass.discovered_rule_ids."""
    ids = metadata_utils.internal_value(session_metadata, DISCOVERED_RULE_IDS_PATH, [])
    return {str(rule_id) for rule_id in ids} if isinstance(ids, list) else set()


async def _engine_turn(
    request: ReplyRequest, host: ParlantHost, agents: TeamAgents, turn: TurnContext
) -> tuple[list[str], list[tuple[str, UsageInfo]], set[str], list[dict]]:
    """Runs one Compass turn for the request in a new session. Returns the reply messages, the usage Parlant
    reported for the turn, as ("provider:model", usage) pairs, the labels the session ended with, and the team's
    rules the turn matched (see matched_rules)."""
    handle = await agents.agent_for(request.team_id, request.train, request.channel)
    container = host.container
    store = container[SessionStore]
    tracer = container[Tracer]
    customer_id = await _customer_for(host, request)
    # Made with the store, not Application.sessions.create: that also warms the matcher's cache for the session's
    # next turns, and this session has only one.
    session = await store.create_session(customer_id=customer_id, agent_id=handle.agent_id)
    TURNS[session.id] = turn
    try:
        await _write_history(store, session, request.history)
        # Parlant's SDK objects (p.Session.current and the like) find the server through this; it isn't set in
        # request tasks.
        p.Server._current_server_var.set(host.server)
        with tracer.fresh_trace("magpie_reply"):
            trace_id = tracer.trace_id
            with host.rules.recording(trace_id) as rule_events, host.usage.recording(trace_id) as recorded:
                emitter = await container[EventEmitterFactory].create_event_emitter(
                    emitting_agent_id=handle.agent_id, session_id=session.id
                )
                failure: Exception | None = None
                try:
                    finished = await container[CompassEngine].process(
                        Context(session_id=session.id, agent_id=handle.agent_id), event_emitter=emitter
                    )
                except Exception as error:
                    finished, failure = False, error
                usage = list(recorded)
        events = await store.list_events(session_id=session.id, trace_id=trace_id)
        try:
            ended = await store.read_session(session.id)
            labels = set(ended.labels)
            admitted = _admitted_rule_ids(ended.metadata)
        except Exception:
            # Labels and matched rules only help people sort and read the inbox, so a failed read never costs the
            # customer the reply. A hand-off still gets needs-human from the caller; recall-only rules go unlisted.
            logger.exception("Couldn't read the labels of the Parlant session for team %s", request.team_id)
            labels, admitted = set(), set()
    finally:
        TURNS.pop(session.id, None)
        await store.delete_session(session.id)

    replies = [str(event.data["message"]) for event in events if _is_reply(event)]
    matched = matched_rules(rule_events, agents.rule_refs(handle.agent_id), admitted=admitted)
    if finished:
        return replies, usage, labels, matched
    errors = [event.data for event in events if event.kind == EventKind.STATUS and event.data.get("status") == "error"]
    if not replies:
        if failure is not None:
            raise failure
        raise EngineTurnFailed(f"Parlant ended the turn without a reply: {errors}")
    # The reply went out before Parlant's post-reply work failed; the customer still gets it.
    logger.error(
        "Parlant failed after the reply for team %s: %s",
        request.team_id,
        failure or errors,
        exc_info=failure,
    )
    return replies, usage, labels, matched


def _is_reply(event: Event) -> bool:
    """An agent message on the turn's trace. A compaction summary is a message on the same trace too (NeverCompact
    should stop it from ever being written), and is never part of the reply."""
    return (
        event.kind == EventKind.MESSAGE
        and event.source == EventSource.AI_AGENT
        and metadata_utils.internal_value(event.metadata, ("source",)) != "compacter"
    )


async def _customer_for(host: ParlantHost, request: ReplyRequest) -> CustomerId:
    """The request's customer as a Parlant customer, made on first use. Identity, facts and whether they're signed in
    come from the request on every turn (TurnContext and the retriever), not from here."""
    customer_id = f"{request.team_id}:{request.customer.id}"
    server = host.server
    if await server.find_customer(id=customer_id) is None:
        try:
            await server.create_customer(name=CUSTOMER_NAME, id=customer_id)
        except ValueError:
            # A concurrent turn for the same customer made it first.
            pass
    return CustomerId(customer_id)


async def _write_history(store: SessionStore, session: Session, history: list[Message]) -> None:
    for message in history:
        if message.role == "customer":
            source = EventSource.CUSTOMER
            participant = {"id": session.customer_id, "display_name": CUSTOMER_NAME}
        else:
            source = EventSource.AI_AGENT
            participant = {"id": session.agent_id, "display_name": AGENT_NAME}
        await store.create_event(
            session_id=session.id,
            source=source,
            kind=EventKind.MESSAGE,
            trace_id=HISTORY_TRACE,
            data={"message": message.content, "participant": participant},
        )


def _anthropic_usage(info: UsageInfo) -> SimpleNamespace:
    """Parlant's usage in the Anthropic shape cost_of reads. Parlant counts cached reads inside input_tokens and keeps
    cache writes in extra meters; Anthropic reports the uncached input alone."""
    extra = info.extra or {}
    return SimpleNamespace(
        input_tokens=info.input_tokens - info.cached_input_tokens,
        output_tokens=info.output_tokens,
        cache_read_input_tokens=info.cached_input_tokens,
        cache_creation_input_tokens=int(extra.get("cache_write_5m_input_tokens", 0)),
        cache_write_1h_input_tokens=int(extra.get("cache_write_1h_input_tokens", 0)),
    )


def _price_name(key: str) -> str | None:
    """The PRICES name for a "provider:model" usage key. Anthropic may answer with a dated model id
    (claude-sonnet-5-5-20261001), which is priced as its model."""
    model = key.split(":", 1)[-1]
    if model in PRICES:
        return model
    return next((name for name in PRICES if model.startswith(f"{name}-")), None)


def _parlant_cost(key: str, info: UsageInfo) -> Decimal:
    model = _price_name(key)
    if model is None:
        if key not in _warned_models:
            _warned_models.add(key)
            logger.warning("No price for %s; its usage counts as $0", key)
        return Decimal("0")
    usage = _anthropic_usage(info)
    # cost_of prices cache writes at the 5-minute rate (1.25x input); 1-hour writes cost twice the input price.
    one_hour_writes = Decimal(usage.cache_write_1h_input_tokens) * PRICES[model]["input"] * 2 / Decimal(1_000_000)
    return cost_of(model, usage) + one_hour_writes


def _add_tokens(tokens: dict[str, int], usage: Any) -> None:
    tokens["input_tokens"] += usage.input_tokens
    tokens["cached_input_tokens"] += getattr(usage, "cache_read_input_tokens", 0) or 0
    tokens["output_tokens"] += usage.output_tokens
