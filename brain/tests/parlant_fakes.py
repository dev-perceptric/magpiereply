"""Offline stand-ins for Parlant's model routes, so tests never call Anthropic or Voyage."""

from __future__ import annotations

import hashlib
import os
import re
import socket
from pathlib import Path
from typing import Any, Mapping

import parlant.sdk as p
from magpie_brain.parlant_host import DECISION_ROUTE, LocalTokenizer, ParlantHost, _moderation_routes, returning

from parlant.core.engines.compass.matching.rule_ranker import RuleRankSchema
from parlant.core.engines.compass.reviewer import ReviewSchema
from parlant.core.nlp.common import UsageInfo
from parlant.core.nlp.decision import DecisionMaker, DecisionResult, PropositionAnswer
from parlant.core.nlp.generation import SchematicGenerationResult, SchematicGenerator
from parlant.core.nlp.generation_info import GenerationInfo

from parlant.core.nlp.embedding import Embedder, EmbeddingResult
from parlant.core.nlp.react import ReactGenerator, Role, TextDelta, TurnBuilder, Usage
from parlant.core.nlp.tokenization import EstimatingTokenizer

FAKE_DIMENSIONS = 64


class FakeReact(ReactGenerator):
    """Calls the first offered tool once, then replies with what it saw."""

    def __init__(self) -> None:
        super().__init__(model="fake-react")
        self.last_history: list[Any] = []

    @property
    def provider_name(self) -> str:
        return "fake"

    def _encode(self, history, tools, tool_choice, *, reasoning=None, hints=None):
        self.last_history = list(history)
        return {"messages": len(history), "tools": [tool.name for tool in tools]}

    async def _raw_stream(self, request):
        yield request

    def _decode(self, raw, builder: TurnBuilder):
        already_called = any(message.role == Role.TOOL for message in self.last_history)
        if raw["tools"] and not already_called:
            builder.tool_call("call1", name=raw["tools"][0], args={})
            return []

        tool_results = [
            part.content
            for message in self.last_history
            if message.role == Role.TOOL
            for part in message.parts
        ]
        text = f"FAKE REPLY (history msgs={raw['messages']}, tool_results={tool_results})"
        builder.text_delta(text)
        return [TextDelta(text=text)]


class ScriptedReact(ReactGenerator):
    """Calls the scripted tools one step at a time, each as (tool name, arguments), then replies with what it saw.

    A scripted tool that isn't offered on the turn fails the test."""

    def __init__(self, calls: list[tuple[str, dict[str, Any]]]) -> None:
        super().__init__(model="fake-react")
        self.calls = list(calls)
        self.last_history: list[Any] = []
        self.offered: list[list[str]] = []

    @property
    def provider_name(self) -> str:
        return "fake"

    def _encode(self, history, tools, tool_choice, *, reasoning=None, hints=None):
        self.last_history = list(history)
        names = [tool.name for tool in tools]
        self.offered.append(names)
        return {"tools": names}

    async def _raw_stream(self, request):
        yield request

    def _decode(self, raw, builder: TurnBuilder):
        if self.calls:
            name, arguments = self.calls.pop(0)
            assert name in raw["tools"], f"{name} is not offered: {raw['tools']}"
            builder.tool_call(f"call-{name}", name=name, args=arguments)
            return []
        tool_results = [
            part.content
            for message in self.last_history
            if message.role == Role.TOOL
            for part in message.parts
        ]
        text = f"SCRIPTED REPLY (tool_results={tool_results})"
        builder.text_delta(text)
        return [TextDelta(text=text)]


def prompt_text(history) -> str:
    """Everything a react request carries as text: instructions, messages, tool calls and tool results."""
    pieces: list[str] = []
    for message in history:
        for part in message.parts:
            pieces.append(str(getattr(part, "text", "") or ""))
            pieces.append(str(getattr(part, "content", "") or ""))
            pieces.append(str(getattr(part, "args", "") or ""))
    return "\n".join(piece for piece in pieces if piece)


class TurnReact(ReactGenerator):
    """A react fake for whole /magpie/reply turns, safe for concurrent turns: each request carries its own state.

    Calls the scripted tools in order, one per step, the first time each step comes up on a turn (a turn's step count
    is read from its history), then replies with reply(prompt_text). Each step reports `usage` as Anthropic's
    claude-sonnet-5-5, or usage(prompt_text) when usage is callable. Set `failing` to make every request raise, like an
    Anthropic 5xx. Every request's prompt text and offered tool names are recorded."""

    def __init__(self, *, calls=(), reply=lambda prompt: "FAKE REPLY\n\nSources: none", usage=None) -> None:
        super().__init__(model="claude-sonnet-5-5")
        self.calls = list(calls)
        self.reply = reply
        self.usage = usage
        self.failing = False
        self.prompts: list[str] = []
        self.offered: list[list[str]] = []

    @property
    def provider_name(self) -> str:
        return "anthropic"

    def _encode(self, history, tools, tool_choice, *, reasoning=None, hints=None):
        prompt = prompt_text(history)
        names = [tool.name for tool in tools]
        self.prompts.append(prompt)
        self.offered.append(names)
        steps_done = sum(1 for message in history if message.role == Role.TOOL and message.tool_results and not any(
            "built-in:" in str(part.content) for part in message.tool_results
        ))
        return {"prompt": prompt, "tools": names, "steps_done": steps_done}

    async def _raw_stream(self, request):
        if self.failing:
            raise RuntimeError("Anthropic returned 529 overloaded")
        yield request

    def _decode(self, raw, builder: TurnBuilder):
        usage = self.usage(raw["prompt"]) if callable(self.usage) else self.usage
        if usage is not None:
            builder.usage = usage
        if raw["steps_done"] < len(self.calls):
            name, arguments = self.calls[raw["steps_done"]]
            # A tool a team marked consequential is offered as its _checked twin; the script names the Magpie tool.
            offered = name if name in raw["tools"] else f"{name}_checked"
            assert offered in raw["tools"], f"{name} is not offered: {raw['tools']}"
            builder.tool_call(f"call-{raw['steps_done']}-{offered}", name=offered, args=arguments)
            return []
        text = self.reply(raw["prompt"])
        builder.text_delta(text)
        return [TextDelta(text=text)]


def sonnet_usage(input_tokens: int, output_tokens: int, cached_input_tokens: int = 0) -> Usage:
    """Usage as Parlant's Anthropic adapter reports it: input_tokens includes the cached reads."""
    return Usage(
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cached_input_tokens=cached_input_tokens,
        model_name="claude-sonnet-5-5",
        requests=1,
    )


class FakeEmbedder(Embedder):
    """Hashes words into a small vector: same words, same direction."""

    async def embed(self, texts: list[str], hints: Mapping[str, Any] = {}) -> EmbeddingResult:
        vectors = []
        for text in texts:
            vector = [0.0] * FAKE_DIMENSIONS
            for word in re.findall(r"[a-z0-9]+", text.lower()):
                vector[int(hashlib.sha256(word.encode()).hexdigest(), 16) % FAKE_DIMENSIONS] += 1.0
            vectors.append(vector)
        return EmbeddingResult(vectors=vectors)

    @property
    def id(self) -> str:
        return "fake-embedder"

    @property
    def max_tokens(self) -> int:
        return 8192

    @property
    def tokenizer(self) -> EstimatingTokenizer:
        return LocalTokenizer()

    @property
    def dimensions(self) -> int:
        return FAKE_DIMENSIONS


def provider(model: Any):
    """A ModelProvider that always hands back the same fake."""

    async def provide(context: Any) -> Any:
        return model

    return provide


async def no_small_model(context: Any) -> Any:
    raise AssertionError("this test has no small-model fake; add one to tests/parlant_fakes.py")


class RankEveryRule(SchematicGenerator[RuleRankSchema]):
    """The rule ranker's small model, offline: every rule it is asked about is relevant (score 10 of 10)."""

    def __init__(self) -> None:
        self.prompts: list[str] = []

    @property
    def schema(self) -> type[RuleRankSchema]:
        return RuleRankSchema

    async def generate(self, prompt, hints: Mapping[str, Any] = {}) -> SchematicGenerationResult[RuleRankSchema]:
        self.prompts.append(prompt if isinstance(prompt, str) else prompt.build())
        return SchematicGenerationResult(
            content=RuleRankSchema(tldr="relevant", s=10),
            info=GenerationInfo(schema_name="RuleRankSchema", model="fake-ranker", duration=0.0, usage=UsageInfo(0, 0)),
        )

    @property
    def id(self) -> str:
        return "fake-ranker"

    @property
    def max_tokens(self) -> int:
        return 8192

    @property
    def tokenizer(self) -> EstimatingTokenizer:
        return LocalTokenizer()


class ApproveEveryReview(SchematicGenerator[ReviewSchema]):
    """The reviewer's small model, offline: finds no breach, so every reviewed tool call goes ahead. Records the prompts."""

    def __init__(self) -> None:
        self.prompts: list[str] = []

    @property
    def schema(self) -> type[ReviewSchema]:
        return ReviewSchema

    async def generate(self, prompt, hints: Mapping[str, Any] = {}) -> SchematicGenerationResult[ReviewSchema]:
        self.prompts.append(prompt if isinstance(prompt, str) else prompt.build())
        return SchematicGenerationResult(
            content=ReviewSchema(breaches_or_discrepancies=False),
            info=GenerationInfo(schema_name="ReviewSchema", model="fake-reviewer", duration=0.0, usage=UsageInfo(0, 0)),
        )

    @property
    def id(self) -> str:
        return "fake-reviewer"

    @property
    def max_tokens(self) -> int:
        return 8192

    @property
    def tokenizer(self) -> EstimatingTokenizer:
        return LocalTokenizer()


class DecideEveryRule(DecisionMaker):
    """The rule ranker's decision model, offline: every question is answered yes (probability 1.0). Records the
    questions of each call."""

    def __init__(self) -> None:
        self.calls: list[list[str]] = []

    async def decide(self, state, questions, hints: Mapping[str, Any] = {}) -> DecisionResult:
        self.calls.append(list(questions))
        return DecisionResult(
            answers={name: PropositionAnswer(probability=1.0) for name in questions},
            info=GenerationInfo(schema_name="Decision", model="fake-decider", duration=0.0, usage=UsageInfo(0, 0)),
        )

    @property
    def id(self) -> str:
        return "fake-decider"

    @property
    def max_tokens(self) -> int:
        return 8192


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def fake_host(
    tool_port: int,
    react: ReactGenerator | None = None,
    ranker: SchematicGenerator | None = None,
    decider: DecisionMaker | None = None,
    moderator: p.ModerationService | None = None,
    tool_reviewer: SchematicGenerator | None = None,
) -> ParlantHost:
    """A host on the fakes above (or the given react fake), in the test DATA_DIR. Not started. With a ranker, the
    rule ranker's route (matching.rank) uses it; with a decider, matching.rank[capability=decision] does, as
    production_models routes HaikuDecisionMaker. With a tool_reviewer, review.tools does. Every other small-model route still fails the test."""
    if ranker is None and decider is None and tool_reviewer is None:
        return ParlantHost.create(
            data_dir=Path(os.environ["DATA_DIR"]),
            tool_port=tool_port,
            react=provider(react or FakeReact()),
            small=no_small_model,
            embedder=FakeEmbedder(),
            tokenizer=LocalTokenizer(),
            moderator=moderator,
        )
    models: dict = {
        "*": "anthropic",
        "react": p.ModelConfig(provider(react or FakeReact())),
        "matching.rank": p.ModelConfig(provider(ranker) if ranker else no_small_model),
        "embedding.*": p.ModelConfig(provider(FakeEmbedder())),
        "tokenizer": p.ModelConfig(provider(LocalTokenizer())),
    }
    for route in ("matching.*", "review.*", "indexing", "compaction"):
        models[route] = p.ModelConfig(no_small_model)
    if tool_reviewer is not None:
        models["review.tools"] = p.ModelConfig(provider(tool_reviewer))
    models.update(_moderation_routes(moderator))
    if decider is not None:
        models[DECISION_ROUTE] = p.ModelConfig(returning(decider))
    return ParlantHost(data_dir=Path(os.environ["DATA_DIR"]), tool_port=tool_port, models=models)
