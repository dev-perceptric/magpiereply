import os
import socket
import subprocess
import sys
import textwrap
from pathlib import Path

import pytest

from magpie_brain.parlant_moderation import HaikuModerator
from magpie_brain.parlant_host import (
    BUDGETS,
    BudgetWatch,
    ConversationBudget,
    FastPolicy,
    LocalTokenizer,
    ParlantHost,
    UsageLedger,
    VoyageEmbedder,
    production_models,
)
from parlant.core.nlp.model_routing import ModelCapability, ModelRouter

from parlant_fakes import FakeEmbedder, FakeReact, fake_host, free_port, no_small_model, provider

BRAIN_DIR = Path(__file__).resolve().parent.parent


def is_listening(port: int) -> bool:
    with socket.socket() as probe:
        return probe.connect_ex(("127.0.0.1", port)) == 0


async def test_host_starts_without_binding_api_port(monkeypatch):
    # Parlant reads its API port from PORT.
    api_port = free_port()
    monkeypatch.setenv("PORT", str(api_port))
    tool_port = free_port()
    host = fake_host(tool_port)

    await host.start()
    try:
        assert host.server.port == api_port
        assert not is_listening(api_port)
        assert is_listening(tool_port)
        assert host.container is host.server.container
    finally:
        await host.stop()

    assert not is_listening(tool_port)


async def test_failed_setup_frees_the_tool_port(monkeypatch):
    tool_port = free_port()
    host = fake_host(tool_port)

    async def broken_training():
        raise RuntimeError("training broke")

    monkeypatch.setattr(host.server, "_process_training", broken_training)

    with pytest.raises(RuntimeError, match="training broke"):
        await host.start()

    assert not is_listening(tool_port)


def test_create_rejects_a_data_dir_parlant_did_not_start_in(tmp_path):
    with pytest.raises(RuntimeError, match="PARLANT_HOME"):
        ParlantHost.create(
            data_dir=tmp_path,
            tool_port=free_port(),
            react=provider(FakeReact()),
            small=no_small_model,
            embedder=FakeEmbedder(),
            tokenizer=LocalTokenizer(),
        )


def test_host_keeps_parlant_files_out_of_the_working_directory(tmp_path):
    # A fresh interpreter, so it doesn't matter which test imported Parlant first.
    working_dir = tmp_path / "cwd"
    data_dir = tmp_path / "data"
    working_dir.mkdir()
    script = textwrap.dedent(
        f"""
        import asyncio, os, socket
        from pathlib import Path
        from magpie_brain.parlant_host import LocalTokenizer, ParlantHost
        from tests.parlant_fakes import FakeEmbedder, FakeReact, no_small_model, provider

        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            port = probe.getsockname()[1]

        async def main():
            host = ParlantHost.create(
                data_dir=Path(os.environ["DATA_DIR"]), tool_port=port, react=provider(FakeReact()),
                small=no_small_model, embedder=FakeEmbedder(), tokenizer=LocalTokenizer(),
            )
            await host.start()
            await host.stop()

        asyncio.run(main())
        """
    )
    env = {**os.environ, "DATA_DIR": str(data_dir), "PYTHONPATH": str(BRAIN_DIR)}
    env.pop("PARLANT_HOME", None)

    finished = subprocess.run(
        [sys.executable, "-c", script], cwd=working_dir, env=env, capture_output=True, text=True, timeout=120
    )

    assert finished.returncode == 0, finished.stderr
    assert list(working_dir.iterdir()) == []
    assert (data_dir / "parlant" / "logs").is_dir()


def test_fast_policy_has_no_delays():
    policy = FastPolicy()

    assert policy.get_process_delay(3) == 0
    assert policy.get_hedge_timeout("react") is None
    assert policy.get_hedge_timeout("matching.rank") is None
    assert policy.get_min_prefill_fan_out() == 0


def test_production_routes_pin_react_to_sonnet(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-anthropic")
    monkeypatch.setenv("VOYAGE_API_KEY", "test-voyage")

    models = production_models()

    assert models["*"] == "anthropic"
    assert models["react"].model == "anthropic:claude-sonnet-5-5"
    assert models["react"].reasoning is None
    for route in ("matching.*", "review.*", "indexing", "compaction"):
        assert models[route].model == "anthropic:claude-haiku-5-5"


async def test_production_routes_resolve_inside_parlant(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-anthropic")
    monkeypatch.setenv("VOYAGE_API_KEY", "test-voyage")
    host = ParlantHost(data_dir=Path(os.environ["DATA_DIR"]), tool_port=free_port(), models=production_models())

    await host.start()
    try:
        router = host.container[ModelRouter]
        react, *_ = await router._resolve_config(context=None, route="react", capability=ModelCapability.REACT)
        rank, *_ = await router._resolve_config(
            context=None, route="matching.rank", capability=ModelCapability.SCHEMATIC
        )
        review, *_ = await router._resolve_config(
            context=None, route="review.message", capability=ModelCapability.SCHEMATIC
        )
        embedder = await router.get_embedder(context=None, route="embedding.rules")
        tokenizer = await router.get_estimating_tokenizer(context=None)
    finally:
        await host.stop()

    assert react.model == "anthropic:claude-sonnet-5-5"
    assert rank.model == "anthropic:claude-haiku-5-5"
    assert review.model == "anthropic:claude-haiku-5-5"
    assert embedder.id == "voyage-3.5"
    assert isinstance(tokenizer, LocalTokenizer)


async def test_voyage_embedder_uses_our_voyage_call():
    calls = []

    async def embed(texts, input_type):
        calls.append((list(texts), input_type))
        return [[float(len(text))] * 1024 for text in texts]

    embedder = VoyageEmbedder(embed)
    result = await embedder.embed(["refund policy", "hi"])

    assert calls == [(["refund policy", "hi"], "document")]
    assert [vector[0] for vector in result.vectors] == [13.0, 2.0]
    assert embedder.id == "voyage-3.5"
    assert embedder.dimensions == 1024
    assert await embedder.tokenizer.estimate_token_count("refund policy") > 0


async def test_voyage_embedder_sends_groups_of_64_in_order():
    batches = []

    async def embed(texts, input_type):
        batches.append(list(texts))
        return [[float(text)] for text in texts]

    texts = [str(number) for number in range(130)]
    result = await VoyageEmbedder(embed).embed(texts)

    assert [len(batch) for batch in batches] == [64, 64, 2]
    assert [vector[0] for vector in result.vectors] == [float(number) for number in range(130)]


async def test_local_tokenizer_counts_without_network():
    assert await LocalTokenizer().estimate_token_count("Where is my order?") > 0


async def test_moderation_routes_resolve():
    host = fake_host(free_port())
    await host.start()
    try:
        router = host.container[ModelRouter]
        for route in ("moderation.agent", "moderation.customer"):
            assert await router.get_moderation_service(context=None, route=route) is not None
    finally:
        await host.stop()


def test_production_models_route_moderation(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "k")
    monkeypatch.setenv("VOYAGE_API_KEY", "k")
    models = production_models()

    assert isinstance(models["moderation.agent"].model.model, HaikuModerator)
    assert models["moderation.customer"].model == "null:null"


async def test_start_hands_the_usage_reporter_to_the_moderator():
    moderator = HaikuModerator(object(), "claude-haiku-5-5")
    host = fake_host(free_port(), moderator=moderator)
    await host.start()
    try:
        assert moderator.usage_reporter is not None
    finally:
        await host.stop()


def cost_context(session_id="s1", trace_id="t1"):
    from parlant.core.cost_control import CostContext

    return CostContext(agent_id="a1", session_id=session_id, customer_id="c1", trace_id=trace_id)


def haiku_usage(input_tokens):
    from parlant.core.nlp.common import UsageInfo

    return UsageInfo(input_tokens=input_tokens, output_tokens=0)


async def test_conversation_budget_denies_steps_and_turns_once_the_cap_is_reached():
    from decimal import Decimal

    from parlant.core.cost_control import WorkKind

    ledger = UsageLedger()
    budget = ConversationBudget(ledger)
    BUDGETS["s1"] = BudgetWatch(spent_usd=Decimal("0.99"), cap_usd=Decimal("1.00"))
    try:
        with ledger.recording("t1"):
            assert (await budget.check(cost_context(), WorkKind.TURN)).allowed
            assert not BUDGETS["s1"].stopped
            # Haiku input is $0.1 a million: 100,000 tokens is the last cent.
            ledger("t1", "anthropic:claude-haiku-5-5", haiku_usage(100_000))
            # Another trace's usage never counts.
            ledger("t2", "anthropic:claude-haiku-5-5", haiku_usage(10_000_000))
            for work in (WorkKind.TURN, WorkKind.STEP):
                verdict = await budget.check(cost_context(), work)
                assert not verdict.allowed
                assert verdict.reason == "conversation budget"
            assert BUDGETS["s1"].stopped
            # Background work is someone else's call, and a session without a budget runs as before.
            assert (await budget.check(cost_context(), WorkKind.BACKGROUND)).allowed
            assert (await budget.check(cost_context(session_id="s2"), WorkKind.STEP)).allowed
    finally:
        BUDGETS.clear()


async def test_host_adds_the_conversation_budget(monkeypatch):
    from parlant.core.cost_control import CompositeCostControlPolicy

    host = fake_host(free_port())
    await host.start()
    try:
        policies = host.container[CompositeCostControlPolicy]._policies
        assert any(isinstance(policy, ConversationBudget) for policy in policies)
    finally:
        await host.stop()
