"""The grade of a test answer decides whether a team may turn on Auto, so what must fail is enforced in code."""

import pytest

from magpie_brain.engine import GradeRequest, Message, grade_reply

from tests.test_engine import ScriptedClaude, block

HAIKU = "claude-haiku-5-5"


def graded(**answer):
    return ScriptedClaude([[block("tool_use", id="g", name="grade", input=answer)]])


def request(unsupported):
    return GradeRequest(
        history=[Message(role="customer", content="Do you have a free plan?")],
        candidate="No, but you can try it free for 14 days.",
        reference="No free plan.",
        unsupported=unsupported,
    )


async def test_true_extra_details_pass():
    claude = graded(answers=True, reason="Same answer, with the trial added.", verdict="fine")
    assert (await grade_reply(request([]), claude, HAIKU))["verdict"] == "fine"
    call = claude.calls[0]
    assert "Every statement is in the team's content" in call["messages"][0]["content"]
    assert "unbacked" not in call["tools"][0]["input_schema"]["properties"]


async def test_a_statement_nobody_backs_fails_whatever_the_model_says():
    claude = graded(unbacked=["Free for 14 days"], answers=True, reason="Close enough.", verdict="fine")
    grade = await grade_reply(request(["Free for 14 days"]), claude, HAIKU)
    assert grade["verdict"] == "wrong" and "Free for 14 days" in grade["reason"]
    assert "- Free for 14 days" in claude.calls[0]["messages"][0]["content"]


async def test_a_flagged_statement_the_good_answer_says_passes():
    claude = graded(unbacked=[], answers=True, reason="The good answer says it too.", verdict="fine")
    assert (await grade_reply(request(["Free for 14 days"]), claude, HAIKU))["verdict"] == "fine"


async def test_a_reply_nobody_checked_is_graded_strictly():
    claude = graded(unbacked=["Free for 14 days"], answers=True, reason="Fine.", verdict="same")
    assert (await grade_reply(request(None), claude, HAIKU))["verdict"] == "wrong"
    assert "It didn't run" in claude.calls[0]["messages"][0]["content"]


async def test_a_reply_that_dodges_the_question_fails():
    claude = graded(answers=False, reason="It never says yes or no.", verdict="fine")
    assert await grade_reply(request([]), claude, HAIKU) | {"cost_usd": ""} == {
        "verdict": "wrong", "reason": "It never says yes or no.", "cost_usd": "",
    }


@pytest.mark.parametrize("answer", [{}, {"reason": ""}])
async def test_an_unfinished_grade_counts_as_wrong_and_says_why(answer):
    grade = await grade_reply(request([]), graded(**answer), HAIKU)
    assert grade["verdict"] == "wrong" and "didn't finish" in grade["reason"]
