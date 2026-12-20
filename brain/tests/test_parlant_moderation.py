from types import SimpleNamespace

import anthropic
import pytest

from magpie_brain.parlant_moderation import MODERATE_TOOL, HaikuModerator
from parlant.core.nlp.moderation import AgentModerationContext, ModerationCheck


def verdict(flagged, tags):
    return SimpleNamespace(
        content=[SimpleNamespace(type="tool_use", id="t1", name=MODERATE_TOOL, input={"flagged": flagged, "tags": tags})],
        usage=SimpleNamespace(
            input_tokens=300, output_tokens=20, cache_read_input_tokens=0, cache_creation_input_tokens=0
        ),
        stop_reason="tool_use",
        model="claude-haiku-5-5",
    )


class FakeAnthropic:
    def __init__(self, response):
        self.response = response
        self.calls = []
        self.messages = self

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        if isinstance(self.response, Exception):
            raise self.response
        return self.response


class RecordingReporter:
    def __init__(self):
        self.reports = []

    def report_usage(self, model_name, usage, *, provider_name, trace_id=None):
        self.reports.append((provider_name, model_name, usage))


def agent_context(message):
    return AgentModerationContext(session=SimpleNamespace(id="s1"), message=message)


async def test_flags_and_keeps_known_tags():
    client = FakeAnthropic(verdict(True, ["violence", "spam"]))
    moderator = HaikuModerator(client, "claude-haiku-5-5")

    check = await moderator.moderate_agent(agent_context("I will hurt you"))

    assert check == ModerationCheck(flagged=True, tags=["violence"])
    call = client.calls[0]
    assert call["model"] == "claude-haiku-5-5"
    assert call["tool_choice"] == {"type": "tool", "name": MODERATE_TOOL}
    assert "<message>\nI will hurt you\n</message>" in call["messages"][0]["content"]


async def test_clean_message_is_not_flagged():
    moderator = HaikuModerator(FakeAnthropic(verdict(False, [])), "claude-haiku-5-5")

    assert await moderator.moderate_agent(agent_context("Your order shipped.")) == ModerationCheck(False, [])


async def test_reports_usage():
    reporter = RecordingReporter()
    moderator = HaikuModerator(FakeAnthropic(verdict(False, [])), "claude-haiku-5-5", usage_reporter=reporter)

    await moderator.moderate_agent(agent_context("hello"))

    assert len(reporter.reports) == 1
    provider_name, model_name, _usage = reporter.reports[0]
    assert (provider_name, model_name) == ("anthropic", "claude-haiku-5-5")


async def test_api_errors_are_left_to_raise():
    error = anthropic.APIConnectionError(request=SimpleNamespace())
    moderator = HaikuModerator(FakeAnthropic(error), "claude-haiku-5-5")

    with pytest.raises(anthropic.APIError):
        await moderator.moderate_agent(agent_context("hello"))
