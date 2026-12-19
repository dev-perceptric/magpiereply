"""Parlant's rule matching in one Haiku call per turn (ENGINE=parlant).

Parlant batches rule ranking (and pruning) only through a DecisionMaker on the route
matching.rank[capability=decision], and Parlant ships one for OpenAI, Gemini and OpenRouter but not for Anthropic.
Without it, every ranked rule is its own Haiku call. HaikuDecisionMaker answers all of a turn's questions in one
messages.create call whose only tool takes a probability per question.
"""

from __future__ import annotations

import json
import logging
import math
import time
from typing import Any, Mapping

import anthropic
from parlant.adapters.nlp.anthropic_service import _to_usage_info
from parlant.core.common import JSONSerializable
from parlant.core.nlp.decision import (
    Criterion,
    DecisionError,
    DecisionMaker,
    DecisionResult,
    Proposition,
    PropositionAnswer,
    Question,
)
from parlant.core.nlp.generation_info import GenerationInfo
from parlant.core.usage_reporter import UsageReporter

logger = logging.getLogger(__name__)

ANSWER_TOOL = "record_answers"
DECISION_MODEL = "claude-haiku-5-5"
# Haiku 5.5's price doubles past 100K input tokens; Parlant splits nothing, so this only tells it our ceiling.
DECISION_MAX_INPUT_TOKENS = 100_000
# About 30 tokens per answer; a turn asks a few dozen questions at most.
OUTPUT_TOKENS_BASE = 512
OUTPUT_TOKENS_PER_QUESTION = 40

SYSTEM_PROMPT = (
    "You judge a customer-support conversation. You get the conversation's state and a list of questions, each "
    "with an id. For every question, estimate the probability (0 to 1) that the answer is yes. Answer every "
    f"question once, by calling {ANSWER_TOOL}."
)

ANSWER_SCHEMA = {
    "type": "object",
    "properties": {
        "answers": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "id": {"type": "string"},
                    "probability": {"type": "number", "minimum": 0, "maximum": 1},
                },
                "required": ["id", "probability"],
            },
        }
    },
    "required": ["answers"],
}


def _text(value: Criterion) -> str:
    return value if isinstance(value, str) else json.dumps(value, indent=2, ensure_ascii=False)


def _question_text(question: Question) -> str:
    """A proposition's instructions, with what yes and no mean when the caller drew that line (the rule ranker sends
    a rule's signals and anti-signals there)."""
    if not isinstance(question, Proposition):
        raise DecisionError(f"HaikuDecisionMaker answers yes/no questions only, not {type(question).__name__}")
    text = _text(question.instructions)
    if question.criteria is None:
        return text
    yes = _text(question.criteria.true)
    no = _text(question.criteria.false)
    return f"{text}\n\nAnswer yes when: {yes}\nAnswer no when: {no}"


def _prompt(state: JSONSerializable, questions: Mapping[str, Question]) -> str:
    rendered = "\n\n".join(
        f'### Question id "{name}"\n{_question_text(question)}' for name, question in questions.items()
    )
    state_text = state if isinstance(state, str) else json.dumps(state, indent=2, ensure_ascii=False)
    return f"# STATE\n{state_text}\n\n# QUESTIONS\n{rendered}"


def _probability(name: str, value: Any) -> float:
    """The model's probability for one question, clamped to 0..1."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or math.isnan(value):
        raise DecisionError(f"Question '{name}' came back with a probability that isn't a number: {value!r}")
    return min(1.0, max(0.0, float(value)))


def _answers(response: Any, questions: Mapping[str, Question]) -> dict[str, PropositionAnswer]:
    """One answer per question, as Parlant's DecisionMaker contract requires: a cut-off response, a missing answer or
    an unreadable probability is a DecisionError, never a silent "no"."""
    if response.stop_reason == "max_tokens":
        raise DecisionError(f"Haiku ran out of output tokens answering {len(questions)} questions")
    block = next(
        (block for block in response.content if block.type == "tool_use" and block.name == ANSWER_TOOL),
        None,
    )
    if block is None:
        raise DecisionError(f"Haiku did not call {ANSWER_TOOL} (stop_reason={response.stop_reason})")
    answers = block.input.get("answers") if isinstance(block.input, dict) else None
    if not isinstance(answers, list):
        raise DecisionError(f"{ANSWER_TOOL} came back without an answers list")

    by_id = {
        str(answer["id"]): answer.get("probability")
        for answer in answers
        if isinstance(answer, dict) and "id" in answer
    }
    extra = sorted(set(by_id) - set(questions))
    if extra:
        logger.warning("Haiku answered questions it wasn't asked: %s", extra)
    missing = [name for name in questions if name not in by_id]
    if missing:
        raise DecisionError(f"No answer came back for questions {missing}")
    return {name: PropositionAnswer(probability=_probability(name, by_id[name])) for name in questions}


class HaikuDecisionMaker(DecisionMaker):
    """Every question about one state, answered by Haiku in one call. Any question left unanswered fails the whole
    decision (DecisionError), which fails the turn rather than quietly skipping a rule."""

    def __init__(
        self,
        client: anthropic.AsyncAnthropic,
        *,
        model_name: str = DECISION_MODEL,
        usage_reporter: UsageReporter | None = None,
    ) -> None:
        self.model_name = model_name
        # Set by ParlantHost.start() once Parlant's container exists; tests pass one directly.
        self.usage_reporter = usage_reporter
        self._client = client

    @property
    def id(self) -> str:
        return f"anthropic/{self.model_name}"

    @property
    def max_tokens(self) -> int:
        return DECISION_MAX_INPUT_TOKENS

    async def decide(
        self,
        state: JSONSerializable,
        questions: Mapping[str, Question],
        hints: Mapping[str, Any] = {},
    ) -> DecisionResult:
        started = time.time()
        try:
            response = await self._client.messages.create(
                model=self.model_name,
                max_tokens=OUTPUT_TOKENS_BASE + OUTPUT_TOKENS_PER_QUESTION * len(questions),
                system=SYSTEM_PROMPT,
                messages=[{"role": "user", "content": _prompt(state, questions)}],
                tools=[
                    {
                        "name": ANSWER_TOOL,
                        "description": "Record the probability of yes for every question, by its id.",
                        "input_schema": ANSWER_SCHEMA,
                    }
                ],
                tool_choice={"type": "tool", "name": ANSWER_TOOL},
                # A forced tool call can't come with thinking, and these are quick judgments.
                thinking={"type": "disabled"},
            )
        except anthropic.APIError as error:
            raise DecisionError(f"Haiku decision request failed: {error}") from error
        duration = time.time() - started

        usage = _to_usage_info(response.usage)
        # Reported here, as Parlant's own decision makers do, so UsageLedger and the turn's cost include it.
        if self.usage_reporter is not None:
            self.usage_reporter.report_usage(self.model_name, usage, provider_name="anthropic")

        return DecisionResult(
            answers=_answers(response, questions),
            info=GenerationInfo(schema_name="Decision", model=self.id, duration=duration, usage=usage),
        )
