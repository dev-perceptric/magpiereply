"""Offline stand-ins for Parlant's model routes, so tests never call Anthropic or Voyage."""

from __future__ import annotations

import hashlib
import os
import re
import socket
from pathlib import Path
from typing import Any, Mapping

from magpie_brain.parlant_host import LocalTokenizer, ParlantHost

from parlant.core.nlp.embedding import Embedder, EmbeddingResult
from parlant.core.nlp.react import ReactGenerator, Role, TextDelta, TurnBuilder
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


def free_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def fake_host(tool_port: int, react: ReactGenerator | None = None) -> ParlantHost:
    """A host on the fakes above (or the given react fake), in the test DATA_DIR. Not started."""
    return ParlantHost.create(
        data_dir=Path(os.environ["DATA_DIR"]),
        tool_port=tool_port,
        react=provider(react or FakeReact()),
        small=no_small_model,
        embedder=FakeEmbedder(),
        tokenizer=LocalTokenizer(),
    )
