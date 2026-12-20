"""Runs one Parlant server inside the brain process (ENGINE=parlant).

Parlant's own API port is never bound: we start the server, set it up the way Parlant does just before serving, and
stop there. Only its tool server listens, on 127.0.0.1 at the tool port, because Parlant calls SDK tools over HTTP.
"""

from __future__ import annotations

import logging
import os
from contextlib import contextmanager
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace
from typing import Any, Iterator, Mapping

# Parlant fixes its home directory (caches, logs) when parlant.sdk is first imported, and falls back to
# ./parlant-data in the working directory. Point it at $DATA_DIR/parlant first; Parlant creates it if missing.
PARLANT_HOME = Path(os.environ.get("DATA_DIR", "/data")) / "parlant"
os.environ["PARLANT_HOME"] = str(PARLANT_HOME)

import anthropic  # noqa: E402
import parlant.sdk as p  # noqa: E402
from lagom import Container, Singleton  # noqa: E402
from parlant.bin.server import PARLANT_HOME_DIR  # noqa: E402
from parlant.core.cost_control import (  # noqa: E402
    CompositeCostControlPolicy,
    CostContext,
    CostControlPolicy,
    CostVerdict,
    WorkKind,
)
from parlant.core.engines.compass.compacter import Compacter  # noqa: E402
from parlant.core.engines.compass.context import EngineContext  # noqa: E402
from parlant.core.engines.compass.optimization_policy import CompassOptimizationPolicy  # noqa: E402
from parlant.core.nlp.embedding import Embedder, EmbeddingResult  # noqa: E402
from parlant.core.nlp.model_routing import ModelProvider, ModelRouteQualifiers  # noqa: E402
from parlant.core.nlp.common import UsageInfo  # noqa: E402
from parlant.core.nlp.tokenization import EstimatingTokenizer, estimate_tokens  # noqa: E402
from parlant.core.tracer import CompositeTracer, Tracer  # noqa: E402
from parlant.core.usage_reporter import UsageReporter  # noqa: E402

from .config import Config  # noqa: E402
from .engine import COST_STEP, PRICES, Budget, cost_of  # noqa: E402
from .knowledge import EMBED_BATCH, VOYAGE_MODEL, Embed, voyage_embedder  # noqa: E402
from .parlant_decide import HaikuDecisionMaker  # noqa: E402
from .parlant_moderation import HaikuModerator  # noqa: E402
from .parlant_trace import RuleRecorder  # noqa: E402

logger = logging.getLogger(__name__)

REACT_MODEL = "anthropic:claude-sonnet-5-5"
SMALL_MODEL = "anthropic:claude-haiku-5-5"
SMALL_ROUTES = ("matching.*", "review.*", "indexing", "compaction")
# Rule ranking (and pruning) as one batched call per turn instead of one per rule.
DECISION_ROUTE = "matching.rank[capability=decision]"
# The decision call sits inside the 10 s speed gate: one retry, each try cut off at 8 s.
DECISION_TIMEOUT_SECONDS = 8.0
DECISION_MAX_RETRIES = 1
# voyage-3.5's default output size and context length.
VOYAGE_DIMENSIONS = 1024
VOYAGE_MAX_TOKENS = 32_000


class FastPolicy(CompassOptimizationPolicy):
    """Turns off the waits Parlant adds for chat UIs: we answer one finished conversation per request."""

    def get_process_delay(self, k: int) -> int:
        return 0

    def get_hedge_timeout(self, route: str, *, qualifiers: ModelRouteQualifiers | None = None) -> float | None:
        return None

    def get_min_prefill_fan_out(self, hints: Mapping[str, Any] = {}) -> int:
        return 0


class SingleUseSessions(CostControlPolicy):
    """Denies Parlant's BACKGROUND work: after replying, it prunes the session's discovered rules and glossary and
    warms caches for the session's next turn. Each of our sessions has one turn and is deleted, so that work is spent
    for nothing (pruning a long conversation of a large team is a Haiku call) and holds up the reply. Turns, steps
    and compaction are not BACKGROUND work and stay allowed."""

    async def check(self, context: CostContext, work: WorkKind) -> CostVerdict:
        if work == WorkKind.BACKGROUND:
            return CostVerdict(allowed=False, reason="single-use session")
        return CostVerdict(allowed=True)


@dataclass
class BudgetWatch:
    """One turn's conversation budget, and whether ConversationBudget stopped the turn."""

    spent_usd: Decimal
    cap_usd: Decimal
    stopped: bool = False

    @classmethod
    def of(cls, budget: Budget) -> BudgetWatch:
        return cls(spent_usd=budget.spent_usd, cap_usd=budget.cap_usd)


# The budget of each running turn, by its Parlant session id (registered and removed like parlant_tools.TURNS).
BUDGETS: dict[str, BudgetWatch] = {}


class ConversationBudget(CostControlPolicy):
    """Stops a turn once the conversation reaches its cap: what it spent before this turn plus what this turn's trace
    has cost so far. Parlant asks before the turn (TURN) and before each react step (STEP), so a denial never cuts a
    reply short; the turn ends with no message and _engine_turn reports it as stopped for budget. Sessions without a
    registered budget, and BACKGROUND work, are left to the other policies."""

    def __init__(self, ledger: UsageLedger) -> None:
        self._ledger = ledger

    async def check(self, context: CostContext, work: WorkKind) -> CostVerdict:
        watch = BUDGETS.get(str(context.session_id))
        if watch is None or work not in (WorkKind.TURN, WorkKind.STEP):
            return CostVerdict(allowed=True)
        live = sum(
            (parlant_cost(key, info).quantize(COST_STEP) for key, info in self._ledger.so_far(context.trace_id)),
            Decimal("0"),
        )
        if watch.spent_usd + live < watch.cap_usd:
            return CostVerdict(allowed=True)
        watch.stopped = True
        return CostVerdict(allowed=False, reason="conversation budget", scope="session")


class NeverCompact(Compacter):
    """Parlant summarizes a long session after replying (past 24K tokens at LOW effort), for the session's later
    turns: an extra Haiku call, and the summary is emitted as a message on the turn's trace. Our sessions have one
    turn, so it never runs. Compaction isn't BACKGROUND work, so SingleUseSessions doesn't cover it."""

    async def needs_compaction(self, context: EngineContext) -> bool:
        return False


class LocalTokenizer(EstimatingTokenizer):
    """Parlant's own tiktoken estimate (o200k_base). Anthropic's tokenizer makes a network call per count."""

    async def estimate_token_count(self, prompt: str) -> int:
        return estimate_tokens(prompt)


class VoyageEmbedder(Embedder):
    """Our Voyage call (knowledge.voyage_embedder) behind Parlant's embedder interface."""

    def __init__(self, embed: Embed) -> None:
        self._embed = embed
        self._tokenizer = LocalTokenizer()

    async def embed(self, texts: list[str], hints: Mapping[str, Any] = {}) -> EmbeddingResult:
        # Parlant compares rule text with conversation text and doesn't say which side a text is on, so both sides
        # are embedded the same way.
        vectors: list[list[float]] = []
        for start in range(0, len(texts), EMBED_BATCH):
            vectors.extend(await self._embed(texts[start : start + EMBED_BATCH], "document"))
        return EmbeddingResult(vectors=vectors)

    @property
    def id(self) -> str:
        return VOYAGE_MODEL

    @property
    def max_tokens(self) -> int:
        return VOYAGE_MAX_TOKENS

    @property
    def tokenizer(self) -> EstimatingTokenizer:
        return self._tokenizer

    @property
    def dimensions(self) -> int:
        return VOYAGE_DIMENSIONS


class UsageLedger:
    """Parlant's usage, kept per trace while a turn records it. One listener for the whole server: Parlant's
    UsageReporter has no way to remove a listener, and filtering by trace id keeps concurrent turns apart."""

    def __init__(self) -> None:
        self._open: dict[str, list[tuple[str, UsageInfo]]] = {}

    def __call__(self, trace_id: str, key: str, usage: UsageInfo) -> None:
        entries = self._open.get(trace_id)
        if entries is not None:
            entries.append((key, usage))

    def so_far(self, trace_id: str) -> list[tuple[str, UsageInfo]]:
        """The entries recorded so far under trace_id; none when no recording is open for it."""
        return list(self._open.get(trace_id, ()))

    @contextmanager
    def recording(self, trace_id: str) -> Iterator[list[tuple[str, UsageInfo]]]:
        """The ("provider:model", usage) entries Parlant reports under trace_id until the block ends."""
        entries: list[tuple[str, UsageInfo]] = []
        self._open[trace_id] = entries
        try:
            yield entries
        finally:
            del self._open[trace_id]


_warned_models: set[str] = set()


def anthropic_usage(info: UsageInfo) -> SimpleNamespace:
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


def price_name(key: str) -> str | None:
    """The PRICES name for a "provider:model" usage key. Anthropic may answer with a dated model id
    (claude-sonnet-5-5-20261001), which is priced as its model."""
    model = key.split(":", 1)[-1]
    if model in PRICES:
        return model
    return next((name for name in PRICES if model.startswith(f"{name}-")), None)


def parlant_cost(key: str, info: UsageInfo) -> Decimal:
    model = price_name(key)
    if model is None:
        if key not in _warned_models:
            _warned_models.add(key)
            logger.warning("No price for %s; its usage counts as $0", key)
        return Decimal("0")
    usage = anthropic_usage(info)
    # cost_of prices cache writes at the 5-minute rate (1.25x input); 1-hour writes cost twice the input price.
    one_hour_writes = Decimal(usage.cache_write_1h_input_tokens) * PRICES[model]["input"] * 2 / Decimal(1_000_000)
    return cost_of(model, usage) + one_hour_writes


def returning(model: Any) -> ModelProvider:
    """A ModelProvider that always hands Parlant the same object."""

    async def provide(context: Any) -> Any:
        return model

    # So ParlantHost.start() can find the decision maker and hand it Parlant's UsageReporter.
    provide.model = model  # type: ignore[attr-defined]
    return provide


def production_models(api_key_env: str = "ANTHROPIC_API_KEY", voyage_key_env: str = "VOYAGE_API_KEY") -> dict:
    """The models= route map for p.Server: Sonnet replies, Haiku for everything small (rule matching batched into one
    call by HaikuDecisionMaker), our Voyage, a local tokenizer.

    react is pinned with no effort qualifiers, so a turn never switches model midway (that would replay Haiku's
    thinking blocks to Sonnet).
    """
    anthropic_args = {"api_key": p.SecretValue(os.environ[api_key_env])}
    embedder = VoyageEmbedder(voyage_embedder(os.environ[voyage_key_env]))
    models: dict = {
        "*": "anthropic",
        "react": p.ModelConfig(REACT_MODEL, args=anthropic_args),
        "embedding.*": p.ModelConfig(returning(embedder)),
        "tokenizer": p.ModelConfig(returning(LocalTokenizer())),
    }
    for route in SMALL_ROUTES:
        models[route] = p.ModelConfig(SMALL_MODEL, args=anthropic_args)
    decider = HaikuDecisionMaker(
        anthropic.AsyncAnthropic(
            api_key=os.environ[api_key_env], timeout=DECISION_TIMEOUT_SECONDS, max_retries=DECISION_MAX_RETRIES
        ),
        model_name=SMALL_MODEL.split(":", 1)[1],
    )
    models[DECISION_ROUTE] = p.ModelConfig(returning(decider))
    # Agent replies get a Haiku check when an agent turns moderation on. Customer messages skip Parlant's moderation.
    moderator = HaikuModerator(anthropic.AsyncAnthropic(api_key=os.environ[api_key_env]), SMALL_MODEL.split(":", 1)[1])
    models.update(_moderation_routes(moderator))
    return models


def _moderation_routes(moderator: p.ModerationService | None) -> dict:
    agent = p.ModelConfig(returning(moderator)) if moderator is not None else p.ModelConfig("null")
    return {"moderation.agent": agent, "moderation.customer": p.ModelConfig("null")}


async def _configure_container(container: Container, rules: RuleRecorder, usage: UsageLedger) -> Container:
    container[CompassOptimizationPolicy] = FastPolicy()
    container[CompositeCostControlPolicy].add(SingleUseSessions())
    container[CompositeCostControlPolicy].add(ConversationBudget(usage))
    container[Compacter] = Singleton(NeverCompact)
    # The engine's parts resolve the tracer after this hook, so they all report rule events to the recorder too.
    tracer = container[Tracer]
    if isinstance(tracer, CompositeTracer):
        tracer.append(rules)
    else:
        container[Tracer] = CompositeTracer([tracer, rules])
    return container


class ParlantHost:
    def __init__(self, *, data_dir: Path, tool_port: int, models: dict) -> None:
        home = (data_dir / "parlant").resolve()
        if home != PARLANT_HOME_DIR.resolve():
            raise RuntimeError(
                f"PARLANT_HOME is {PARLANT_HOME_DIR}, fixed when Parlant was imported, but this host wants {home}. "
                "Set DATA_DIR before importing magpie_brain.parlant_host."
            )
        self.usage = UsageLedger()
        self.rules = RuleRecorder()

        async def configure_container(container: Container) -> Container:
            return await _configure_container(container, self.rules, self.usage)

        self._server = p.Server(
            models=models,
            session_store="transient",
            customer_store="transient",
            hot_reload=False,
            diagnostic_reports=False,
            tool_service_port=tool_port,
            configure_container=configure_container,
        )
        self._models = models

    @classmethod
    def create(
        cls,
        *,
        data_dir: Path,
        tool_port: int,
        react: ModelProvider,
        small: ModelProvider,
        embedder: Embedder,
        tokenizer: EstimatingTokenizer,
        moderator: p.ModerationService | None = None,
    ) -> ParlantHost:
        """A host on the given models; tests pass fakes here."""
        models: dict = {
            "*": "anthropic",
            "react": p.ModelConfig(react),
            "embedding.*": p.ModelConfig(returning(embedder)),
            "tokenizer": p.ModelConfig(returning(tokenizer)),
        }
        for route in SMALL_ROUTES:
            models[route] = p.ModelConfig(small)
        models.update(_moderation_routes(moderator))
        return cls(data_dir=data_dir, tool_port=tool_port, models=models)

    @property
    def server(self) -> p.Server:
        return self._server

    @property
    def container(self) -> Container:
        return self._server.container

    async def start(self) -> None:
        """Starts Parlant and runs its pre-serve setup (what Server.__aexit__ does before uvicorn), without serving."""
        await self._server.__aenter__()
        reporter = self.container[UsageReporter]
        reporter.add_listener(self.usage)
        for config in self._models.values():
            model = getattr(getattr(config, "model", None), "model", None)
            if isinstance(model, (HaikuDecisionMaker, HaikuModerator)):
                model.usage_reporter = reporter
        try:
            await self._server._process_indexing_enrichment()
            await self._server._process_training()
            await self._server._setup_retrievers()
        except BaseException:
            # Free the tool port before giving up.
            await self.stop()
            raise
        self._server._finished_setup = True

    async def stop(self) -> None:
        # Server.__aexit__ without an exception starts serving the API; with one, it only shuts down.
        try:
            raise RuntimeError("brain shutting down")
        except RuntimeError as shutdown:
            await self._server.__aexit__(type(shutdown), shutdown, shutdown.__traceback__)


def production_host(config: Config) -> ParlantHost:
    return ParlantHost(data_dir=config.data_dir, tool_port=config.parlant_tool_port, models=production_models())
