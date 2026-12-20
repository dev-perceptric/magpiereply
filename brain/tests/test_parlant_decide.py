import logging
import re
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from magpie_brain import parlant_engine
from magpie_brain.engine import Customer, Message, ReplyRequest
from magpie_brain.parlant_decide import ANSWER_TOOL, HaikuDecisionMaker
from magpie_brain.parlant_engine import ParlantEngine, run_parlant_reply
from magpie_brain.parlant_host import (
    DECISION_MAX_RETRIES,
    DECISION_TIMEOUT_SECONDS,
    SMALL_MODEL,
    NeverCompact,
    production_models,
)
from magpie_brain.train import GuidanceLine, ProcedureModel, ProcedureStep, Train
from parlant.core.engines.compass.compacter import Compacter, CompactionResult
from parlant.core.nlp.common import UsageInfo
from parlant.core.nlp.generation_info import GenerationInfo
from parlant.core.nlp.tokenization import estimate_tokens
from parlant.core.nlp.decision import DecisionError, Proposition, PropositionAnswer, PropositionCriteria
from parlant.core.sessions import SessionStore
from parlant.sdk import _CachedIndexer

from parlant_fakes import DecideEveryRule, RankEveryRule, TurnReact, fake_host, free_port


def answered(answers, *, input_tokens=900, output_tokens=60, cache_read=100):
    return SimpleNamespace(
        content=[SimpleNamespace(type="tool_use", id="t1", name=ANSWER_TOOL, input={"answers": answers})],
        usage=SimpleNamespace(
            input_tokens=input_tokens,
            output_tokens=output_tokens,
            cache_read_input_tokens=cache_read,
            cache_creation_input_tokens=0,
        ),
        stop_reason="tool_use",
        model="claude-haiku-5-5",
    )


class FakeAnthropic:
    """messages.create plays back fixed responses and records what it was sent."""

    def __init__(self, *responses):
        self.responses = list(responses)
        self.calls = []
        self.messages = self

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        if len(self.responses) > 1:
            return self.responses.pop(0)
        return self.responses[0]


class AnswerEveryQuestion(FakeAnthropic):
    """Answers every question in the prompt with the given probability."""

    def __init__(self, probability=1.0, **usage):
        super().__init__()
        self.probability = probability
        self.usage = usage

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        ids = re.findall(r'### Question id "([^"]+)"', kwargs["messages"][0]["content"])
        return answered([{"id": name, "probability": self.probability} for name in ids], **self.usage)


class RecordingReporter:
    def __init__(self):
        self.reports = []

    def report_usage(self, model_name, usage, *, provider_name, trace_id=None):
        self.reports.append((provider_name, model_name, usage))


def questions(count):
    return {
        f"rule-{n}": Proposition(
            instructions={"rule": f"Rule {n}", "question": "Does the `rule` apply?"},
            criteria=PropositionCriteria(true="It governs the conversation.", false="It does not."),
        )
        for n in range(count)
    }


async def test_one_call_for_many_questions():
    client = FakeAnthropic(answered([{"id": f"rule-{n}", "probability": 0.9} for n in range(12)]))
    reporter = RecordingReporter()
    decider = HaikuDecisionMaker(client, usage_reporter=reporter)

    result = await decider.decide("CONVERSATION: customer wants a refund", questions(12))

    assert len(client.calls) == 1
    call = client.calls[0]
    assert call["model"] == "claude-haiku-5-5"
    assert call["tool_choice"] == {"type": "tool", "name": ANSWER_TOOL}
    assert [tool["name"] for tool in call["tools"]] == [ANSWER_TOOL]
    assert call["thinking"] == {"type": "disabled"}
    prompt = call["messages"][0]["content"]
    assert "customer wants a refund" in prompt
    assert all(f'"rule-{n}"' in prompt for n in range(12))
    assert "It governs the conversation." in prompt
    assert set(result.answers) == {f"rule-{n}" for n in range(12)}
    assert all(answer == PropositionAnswer(probability=0.9) for answer in result.answers.values())
    assert decider.id == "anthropic/claude-haiku-5-5"
    # Reported like Parlant's Anthropic adapter: cached reads count inside input_tokens.
    assert reporter.reports == [("anthropic", "claude-haiku-5-5", UsageInfo(1000, 60, 100, extra={}))]
    assert result.info.usage.input_tokens == 1000


async def test_a_missing_answer_is_a_decision_error():
    client = FakeAnthropic(answered([{"id": "rule-0", "probability": 0.8}]))
    decider = HaikuDecisionMaker(client)

    with pytest.raises(DecisionError, match="rule-1"):
        await decider.decide("state", questions(3))


async def test_a_cut_off_answer_is_a_decision_error():
    response = answered([{"id": f"rule-{n}", "probability": 0.8} for n in range(3)])
    response.stop_reason = "max_tokens"
    decider = HaikuDecisionMaker(FakeAnthropic(response))

    with pytest.raises(DecisionError, match="output tokens"):
        await decider.decide("state", questions(3))


async def test_a_probability_that_is_not_a_number_is_a_decision_error():
    client = FakeAnthropic(answered([{"id": "rule-0", "probability": 0.8}, {"id": "rule-1", "probability": "high"}]))
    decider = HaikuDecisionMaker(client)

    with pytest.raises(DecisionError, match="rule-1"):
        await decider.decide("state", questions(2))


async def test_answers_to_questions_not_asked_are_logged(caplog):
    client = FakeAnthropic(answered([{"id": "rule-0", "probability": 0.8}, {"id": "not-asked", "probability": 1}]))
    decider = HaikuDecisionMaker(client)

    with caplog.at_level(logging.WARNING, logger="magpie_brain.parlant_decide"):
        result = await decider.decide("state", questions(1))

    assert result.answers == {"rule-0": PropositionAnswer(probability=0.8)}
    assert "not-asked" in caplog.text


async def test_no_tool_answer_is_a_decision_error():
    response = answered([])
    response.content = [SimpleNamespace(type="text", text="I can't.")]
    decider = HaikuDecisionMaker(FakeAnthropic(response))

    with pytest.raises(DecisionError):
        await decider.decide("state", questions(2))


def test_route_registered_for_decision_capability(monkeypatch):
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-key")
    monkeypatch.setenv("VOYAGE_API_KEY", "test-key")

    models = production_models()

    decider = models["matching.rank[capability=decision]"].model.model
    assert isinstance(decider, HaikuDecisionMaker)
    assert decider.model_name == SMALL_MODEL.split(":", 1)[1]
    assert decider._client.timeout == DECISION_TIMEOUT_SECONDS
    assert decider._client.max_retries == DECISION_MAX_RETRIES


# Whole turns on fake Parlant, counting the small-model calls rule matching makes.

class NoKnowledge:
    async def search(self, team_id, query):
        return []


# 6 guidance lines (MEDIUM), 2 escalation lines (HIGH, labelled), 1 procedure (HIGH), plus the always-on core rules.
TEAM = Train(
    guidance=[
        GuidanceLine(id=f"g{n}", category="other", title=f"Guideline {n}", text=f"Do thing number {n}.")
        for n in range(1, 7)
    ],
    escalation_guidance=["The customer asks about a wholesale order.", "The customer threatens legal action."],
    procedures=[
        ProcedureModel(
            id="refund",
            title="Refund a damaged item",
            when="The item arrived damaged.",
            steps=[ProcedureStep(id="1", kind="instruction", text="Ask for a photo.")],
        )
    ],
)
# Enough lines for Parlant's post-turn pruning of discovered rules (more than 30).
BIG_TEAM = Train(
    guidance=[
        GuidanceLine(
            id=f"g{n}", category="other", title=f"Refund guideline {n}", text=f"For a damaged refund order, do step {n}."
        )
        for n in range(1, 41)
    ]
)


@pytest.fixture
async def start(monkeypatch):
    hosts = []

    async def started(**models):
        react = TurnReact()
        host = fake_host(free_port(), react=react, **models)
        engine = ParlantEngine(host)
        await host.start()
        hosts.append(host)

        async def fake_index_rule(entity_id, g, title=None, agent_id=None, *args, **kwargs):
            return _CachedIndexer.RuleIndexingResult(
                references_other_policies=False, signals=[f"{title} signal"], anti_signals=[], title=None
            )

        monkeypatch.setattr(host.server._cached_indexer, "index_rule", fake_index_rule)
        return SimpleNamespace(host=host, agents=engine.agents, react=react)

    yield started
    for host in hosts:
        await host.stop()


def turn_request(train, history=None):
    return ReplyRequest(
        team_id="team-a",
        customer=Customer(id="9", name="Maya", email="maya@example.com", verified=True),
        history=history or [Message(role="customer", content="My order arrived damaged, I want a refund")],
        train=train,
    )


def long_history():
    history = []
    for n in range(12):
        history.append(Message(role="customer", content=f"My refund order {n} arrived damaged"))
        history.append(Message(role="agent", content="Sorry to hear that."))
    history.append(Message(role="customer", content="Refund my damaged order please"))
    return history


async def reply(parlant, request):
    return await run_parlant_reply(request, parlant.host, parlant.agents, NoKnowledge(), None, None, None, None)


async def test_rule_matching_without_a_decision_model_is_one_call_per_ranked_rule(start):
    """The before picture: each labelled escalation line is its own Haiku call."""
    ranker = RankEveryRule()
    parlant = await start(ranker=ranker)
    parlant.react.calls = [("start_procedure", {"procedure_id": "refund"})]

    await reply(parlant, turn_request(TEAM))

    assert len(ranker.prompts) == 2


async def test_rule_matching_is_one_call_per_turn(start):
    decider = DecideEveryRule()
    parlant = await start(decider=decider)
    parlant.react.calls = [("start_procedure", {"procedure_id": "refund"})]

    out = await reply(parlant, turn_request(TEAM))

    assert out["procedure"] is not None
    # One call judges both escalation lines and the procedure (the HIGH-weight rules); guidance is recalled.
    assert [len(asked) for asked in decider.calls] == [3]


async def test_no_background_work_after_the_reply(start):
    """Parlant prunes a session's discovered rules after replying; our sessions are used once, so that call is
    skipped."""
    decider = DecideEveryRule()
    parlant = await start(decider=decider)

    await reply(parlant, turn_request(BIG_TEAM, long_history()))

    assert decider.calls == []


async def test_background_work_would_otherwise_cost_a_call(start, monkeypatch):
    """The same turn with Parlant's default (allow everything) policy: the post-reply pruning is a Haiku call."""
    from parlant.core.cost_control import CompositeCostControlPolicy

    decider = DecideEveryRule()
    parlant = await start(decider=decider)
    monkeypatch.setattr(parlant.host.container[CompositeCostControlPolicy], "_policies", [])

    await reply(parlant, turn_request(BIG_TEAM, long_history()))

    assert len(decider.calls) == 1


async def test_decision_usage_counts_in_the_turns_cost(start):
    client = AnswerEveryQuestion(input_tokens=10_000, output_tokens=1_000, cache_read=0)
    parlant = await start(decider=HaikuDecisionMaker(client))

    out = await reply(parlant, turn_request(TEAM))

    assert len(client.calls) == 1
    # Haiku 5.5: 10,000 input at $0.10/M and 1,000 output at $0.50/M; the fake react reports nothing.
    assert out["cost_usd"] == "0.00150"
    assert out["tokens"] == {"input_tokens": 10_000, "cached_input_tokens": 0, "output_tokens": 1_000}


async def test_a_failed_decision_fails_the_turn(start):
    """Never a silent no-match: a decision with an answer missing is a 502 the agent already handles."""
    client = FakeAnthropic(answered([]))
    parlant = await start(decider=HaikuDecisionMaker(client))

    with pytest.raises(HTTPException) as failure:
        await reply(parlant, turn_request(TEAM))

    assert len(client.calls) == 1
    assert failure.value.status_code == 502
    assert failure.value.detail == "brain_engine_failed"


def very_long_history():
    """Well past Parlant's 24K-token compaction threshold at LOW effort."""
    words = " ".join(f"word{n}" for n in range(400))
    history = []
    for n in range(40):
        history.append(Message(role="customer", content=f"Message {n} about my damaged order: {words}"))
        history.append(Message(role="agent", content=f"Reply {n}: {words}"))
    history.append(Message(role="customer", content="So can I get a refund?"))
    return history


async def test_a_long_session_is_never_compacted(start, monkeypatch):
    compactions = []

    async def compact(self, context):
        compactions.append(context)
        raise AssertionError("compaction should not run")

    monkeypatch.setattr(Compacter, "compact", compact)
    decider = DecideEveryRule()
    parlant = await start(decider=decider)
    history = very_long_history()
    assert estimate_tokens("\n".join(message.content for message in history)) > 24_000

    out = await reply(parlant, turn_request(TEAM, history))

    assert compactions == []
    assert len(decider.calls) == 1
    assert out["reply"] == "FAKE REPLY"


async def test_a_compaction_summary_is_never_part_of_the_reply(start, monkeypatch):
    async def needs_compaction(self, context):
        return True

    async def compact(self, context):
        info = GenerationInfo(schema_name="CompactionSchema", model="fake", duration=0.0, usage=UsageInfo(0, 0))
        return CompactionResult(summary="SUMMARY OF EARLIER TURNS", generation_info=info)

    monkeypatch.setattr(NeverCompact, "needs_compaction", needs_compaction)
    monkeypatch.setattr(Compacter, "compact", compact)
    parlant = await start(decider=DecideEveryRule())
    store = parlant.host.container[SessionStore]
    real_list_events = store.list_events
    listed = []

    async def list_events(*args, **kwargs):
        events = await real_list_events(*args, **kwargs)
        listed.extend(events)
        return events

    monkeypatch.setattr(store, "list_events", list_events)

    out = await reply(parlant, turn_request(TEAM, very_long_history()))

    summaries = [event for event in listed if event.data.get("message") == "SUMMARY OF EARLIER TURNS"]
    assert len(summaries) == 1
    assert out["reply"] == "FAKE REPLY"


async def test_reply_survives_a_failure_after_it_was_emitted(start, monkeypatch, caplog):
    parlant = await start(ranker=RankEveryRule())
    real_process = parlant_engine.CompassEngine.process

    async def process_then_fail(self, context, event_emitter):
        await real_process(self, context, event_emitter)
        raise RuntimeError("finalizing blew up")

    monkeypatch.setattr(parlant_engine.CompassEngine, "process", process_then_fail)

    out = await reply(parlant, turn_request(Train()))

    assert out["reply"] == "FAKE REPLY"
    assert "finalizing blew up" in caplog.text


async def test_reply_survives_process_returning_false_after_it_was_emitted(start, monkeypatch, caplog):
    parlant = await start(ranker=RankEveryRule())
    real_process = parlant_engine.CompassEngine.process

    async def process_then_false(self, context, event_emitter):
        await real_process(self, context, event_emitter)
        return False

    monkeypatch.setattr(parlant_engine.CompassEngine, "process", process_then_false)

    out = await reply(parlant, turn_request(Train()))

    assert out["reply"] == "FAKE REPLY"
    assert "after the reply" in caplog.text


async def test_failure_before_any_reply_is_still_502(start, monkeypatch):
    parlant = await start(ranker=RankEveryRule())

    async def fail_at_once(self, context, event_emitter):
        raise RuntimeError("no reply at all")

    monkeypatch.setattr(parlant_engine.CompassEngine, "process", fail_at_once)

    with pytest.raises(HTTPException) as failure:
        await reply(parlant, turn_request(Train()))

    assert failure.value.status_code == 502
