import asyncio
import inspect
import logging
import re
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from magpie_brain.apps import Actions
from magpie_brain.engine import Budget, Customer, Message, ReplyRequest
from magpie_brain.knowledge import Hit
from magpie_brain.parlant_engine import ParlantEngine, _parlant_cost, run_parlant_reply
from magpie_brain.parlant_host import BUDGETS
from magpie_brain.parlant_tools import TURNS
from magpie_brain.stripe import FixtureStripe
from magpie_brain.train import GuidanceLine, Train
from parlant.core.engines.compass.engine import CompassEngine
from parlant.core.nlp.common import UsageInfo
from parlant.core.nlp.react import Usage
from parlant.core.sessions import SessionStore
from parlant.sdk import _CachedIndexer

from parlant_fakes import ApproveEveryReview, RankEveryRule, TurnReact, fake_host, free_port, sonnet_usage
from test_engine import OddClaude, ScriptedClaude, block

FIXTURE = Path(__file__).resolve().parent.parent / "trial" / "stripe_fixture.json"
MAYA = "maya.chen@example.com"
RESPONSE_KEYS = {
    "reply",
    "sources",
    "guidance",
    "check",
    "handoff_note",
    "guard",
    "masked_messages",
    "tools",
    "proposals",
    "handoff",
    "labels",
    "procedure",
    "verification_email",
    "seconds",
    "cost_usd",
    "tokens",
    "matched",
    "tool_results",
    "usage",
    "stopped",
    "engine",
}
REFUND_HIT = Hit(article_id="12", title="Refunds", url="https://help.example.com/12", text="Refunds take 5 to 10 business days.", score=0.9)


class TeamKnowledge:
    """Each team's help articles, and every search made."""

    def __init__(self, hits_by_team=None) -> None:
        self.hits_by_team = hits_by_team or {}
        self.searches: list[tuple[str, str]] = []

    async def search(self, team_id, query):
        self.searches.append((team_id, query))
        return list(self.hits_by_team.get(team_id, []))


def passed_review(handoff_note=""):
    return [block("tool_use", id="r1", name="report", input={"unsupported": [], "handoff_note": handoff_note, "attack": False})]


def reply_request(
    text="I was charged twice",
    *,
    team_id="team-a",
    customer_id="9",
    verified=True,
    preview=False,
    train=None,
):
    return ReplyRequest(
        team_id=team_id,
        customer=Customer(id=customer_id, name="Maya", email=MAYA, verified=verified),
        history=[Message(role="customer", content=text)],
        preview=preview,
        train=train or Train(),
    )


async def parlant_on(monkeypatch, **fakes):
    react = TurnReact()
    host = fake_host(free_port(), react=react, ranker=RankEveryRule(), **fakes)
    engine = ParlantEngine(host)
    await host.start()

    # Indexing asks the small model for signals; answer offline instead.
    async def fake_index_rule(entity_id, g, title=None, agent_id=None, *args, **kwargs):
        return _CachedIndexer.RuleIndexingResult(
            references_other_policies=False, signals=[f"{title} signal"], anti_signals=[], title=None
        )

    monkeypatch.setattr(host.server._cached_indexer, "index_rule", fake_index_rule)
    return SimpleNamespace(host=host, agents=engine.agents, react=react)


@pytest.fixture
async def parlant(monkeypatch):
    started = await parlant_on(monkeypatch)
    try:
        yield started
    finally:
        await started.host.stop()


@pytest.fixture
async def parlant_with_tool_review(monkeypatch):
    reviewer = ApproveEveryReview()
    started = await parlant_on(monkeypatch, tool_reviewer=reviewer)
    started.reviewer = reviewer
    try:
        yield started
    finally:
        await started.host.stop()


async def answer(parlant, request, *, knowledge=None, stripe=None, claude=None, review_model=None, mask=None):
    return await run_parlant_reply(
        request,
        parlant.host,
        parlant.agents,
        knowledge or TeamKnowledge(),
        stripe,
        claude,
        review_model,
        mask,
    )


async def test_response_has_exactly_todays_keys(parlant):
    out = await answer(parlant, reply_request())

    assert set(out) == RESPONSE_KEYS
    assert out["reply"] == "FAKE REPLY"
    assert out["masked_messages"] == 0
    assert out["stopped"] is None
    assert out["engine"] == "parlant"
    assert TURNS == {}


async def test_reply_and_sources_from_turn(parlant):
    refunds = GuidanceLine(id="g-refunds", category="other", title="Refund timing", text="Always give the refund timing.")
    parlant.react.reply = lambda prompt: "Refunds take 5 to 10 business days.\n\nSources: 12, G1"
    parlant.react.usage = sonnet_usage(1200, 100, cached_input_tokens=200)
    claude = ScriptedClaude([passed_review()])
    knowledge = TeamKnowledge({"team-a": [REFUND_HIT]})

    out = await answer(
        parlant,
        reply_request("How long do refunds take?", train=Train(guidance=[refunds])),
        knowledge=knowledge,
        claude=claude,
        review_model="claude-haiku-5-5",
    )

    assert out["reply"] == "Refunds take 5 to 10 business days."
    assert out["sources"] == [{"id": "12", "title": "Refunds", "url": "https://help.example.com/12"}]
    assert out["guidance"] == ["g-refunds"]
    assert out["check"] == {"passed": True, "unsupported": []}
    assert out["guard"] == {"flagged": False}
    assert knowledge.searches == [("team-a", "How long do refunds take?")]
    # The model read the article and the team's guideline.
    assert "Refunds take 5 to 10 business days." in parlant.react.prompts[-1]
    assert "Always give the refund timing." in parlant.react.prompts[-1]
    # The review read the same article.
    assert "Refunds take 5 to 10 business days." in claude.calls[0]["messages"][0]["content"]
    # Sonnet: 1,000 uncached in, 200 cached, 100 out = $0.00304; the Haiku review, 1,000 in and 100 out = $0.00015.
    assert out["cost_usd"] == "0.00319"
    assert out["tokens"] == {"input_tokens": 2000, "cached_input_tokens": 200, "output_tokens": 200}


async def test_handoff_tool_sets_handoff_and_note(parlant):
    parlant.react.calls = [("transfer_to_human", {"reason": "chargeback", "team": "Billing"})]
    parlant.react.reply = lambda prompt: "I'm passing you to our billing team.\n\nSources: none"
    claude = ScriptedClaude([passed_review("Maya wants to reverse a charge.")])

    out = await answer(
        parlant,
        reply_request("I'll file a chargeback", train=Train(handoff_teams=["Billing", "Shipping"])),
        claude=claude,
        review_model="claude-haiku-5-5",
    )

    assert out["reply"] == "I'm passing you to our billing team."
    assert out["handoff"] == {"team": "Billing", "reason": "chargeback"}
    assert out["handoff_note"] == "Maya wants to reverse a charge."
    assert out["tools"] == [{"name": "transfer_to_human", "arguments": {"reason": "chargeback", "team": "Billing"}, "refused": None}]
    assert out["labels"] == ["needs-human"]
    assert "Handoff to Billing: chargeback" in claude.calls[0]["messages"][0]["content"]


async def test_a_reply_that_promises_a_person_hands_off(parlant):
    parlant.react.reply = lambda prompt: "I'm sorry. A teammate will pick this up.\n\nSources: none"
    review = passed_review("Maya's vase broke.")
    review[0].input["promises_person"] = True

    out = await answer(parlant, reply_request("my vase broke"), claude=ScriptedClaude([review]), review_model="claude-haiku-5-5")

    assert out["handoff"] == {"team": None, "reason": "Magpie told the customer that a person will follow up."}
    assert out["handoff_note"] == "Maya's vase broke."
    assert out["labels"] == ["needs-human"]


async def test_matched_rule_label_reaches_response(parlant):
    refunds = GuidanceLine(id="g-refunds", category="other", title="Refund timing", text="Give the refund timing.", labels=["refund"])

    out = await answer(parlant, reply_request("When do I get my money back?", train=Train(guidance=[refunds])))

    assert out["labels"] == ["refund"]


async def test_failed_label_read_keeps_the_reply_and_the_handoff_label(parlant, monkeypatch, caplog):
    store = parlant.host.container[SessionStore]
    read_session = store.read_session

    async def read_fails_for_labels(session_id, *args, **kwargs):
        # Parlant reads the session all through the turn; only Magpie's read of the labels afterwards fails.
        if inspect.stack()[1].function == "_engine_turn":
            raise RuntimeError("session store unavailable")
        return await read_session(session_id, *args, **kwargs)

    monkeypatch.setattr(store, "read_session", read_fails_for_labels)
    parlant.react.calls = [("transfer_to_human", {"reason": "chargeback"})]
    refunds = GuidanceLine(id="g-refunds", category="other", title="Refund timing", text="Give the refund timing.", labels=["refund"])

    with caplog.at_level(logging.ERROR, logger="magpie_brain.parlant_engine"):
        out = await answer(parlant, reply_request("I'll file a chargeback", train=Train(guidance=[refunds])))

    assert out["reply"] == "FAKE REPLY"
    assert out["labels"] == ["needs-human"]
    assert "Couldn't read the labels" in caplog.text
    assert "session store unavailable" in caplog.text


async def test_no_labels_without_a_labelled_rule_or_handoff(parlant):
    out = await answer(parlant, reply_request())

    assert out["labels"] == []


async def test_default_train_checks_the_refund_and_records_the_plain_name(parlant_with_tool_review):
    parlant = parlant_with_tool_review
    parlant.react.calls = [("list_recent_charges", {}), ("propose_refund", {"charge_id": "pi_trial_maya_2"})]

    out = await answer(parlant, reply_request(train=Train()), stripe=FixtureStripe(FIXTURE))

    assert "propose_refund_checked" in {name for offered in parlant.react.offered for name in offered}
    assert parlant.reviewer.prompts, "the review.tools step never ran"
    assert [proposal["charge_id"] for proposal in out["proposals"]] == ["pi_trial_maya_2"]
    assert [tool["name"] for tool in out["tools"]] == ["list_recent_charges", "propose_refund"]


@pytest.mark.parametrize(
    ("tool", "arguments", "agent_says"),
    [
        ("propose_refund", {"charge_id": "pi_trial_maya_2"}, {"say": "A teammate handles it.", "handoff": {"team": "Billing", "reason": "Disputed."}}),
        ("confirm_refund", {"answer": "yes"}, {"say": "A teammate reviews it.", "action": {"id": 1}}),
    ],
)
async def test_the_agent_decides_refunds_in_a_parlant_turn(parlant, monkeypatch, tool, arguments, agent_says):
    calls = []

    async def at_the_agent(actions, name, given):
        calls.append((actions.token, name, given))
        return agent_says

    monkeypatch.setattr("magpie_brain.engine.call_action", at_the_agent)
    parlant.react.calls = [(tool, arguments)]
    request = reply_request(train=Train(consequential_tools=[]))
    request.actions = Actions(url="http://agent.test/actions", token="pass", can_answer=True, open=["Ask about the $34.00 charge."])

    out = await answer(parlant, request, stripe=FixtureStripe(FIXTURE))

    assert calls == [("pass", tool, arguments)]
    assert [used["name"] for used in out["tools"]] == [tool]
    assert out["proposals"] == []
    assert out["handoff"] == agent_says.get("handoff")


async def test_preview_turn_proposes_nothing(parlant):
    parlant.react.calls = [("list_recent_charges", {}), ("propose_refund", {"charge_id": "pi_trial_maya_2"})]

    out = await answer(parlant, reply_request(preview=True, train=Train(consequential_tools=[])), stripe=FixtureStripe(FIXTURE))

    assert out["proposals"] == []
    assert [tool["name"] for tool in out["tools"]] == ["list_recent_charges", "propose_refund"]
    assert out["tools"][1]["preview"] is True
    assert out["tools"][1]["would"] == {"charge_id": "pi_trial_maya_2", "amount": "34.00 USD"}


async def test_unverified_customer_gets_no_charges_whatever_the_model_passes(parlant):
    class SpyStripe(FixtureStripe):
        asked: list[str] = []

        async def charges_for(self, email):
            self.asked.append(email)
            return await super().charges_for(email)

    stripe = SpyStripe(FIXTURE)
    parlant.react.calls = [("list_recent_charges", {}), ("propose_refund", {"charge_id": "pi_trial_maya_2"})]

    out = await answer(parlant, reply_request(verified=False, train=Train(consequential_tools=[])), stripe=stripe)

    assert stripe.asked == []
    assert [tool["refused"] for tool in out["tools"]] == ["not_verified", "not_verified"]
    assert out["proposals"] == []


async def test_masking_happens_before_parlant(parlant):
    card = "4242 4242 4242 4242"

    def mask(text):
        return text.replace(card, "<CARD>")

    out = await answer(parlant, reply_request(f"My card {card} was charged twice"), mask=mask)

    assert out["masked_messages"] == 1
    assert parlant.react.prompts
    assert all(card not in prompt for prompt in parlant.react.prompts)
    assert "My card <CARD> was charged twice" in parlant.react.prompts[-1]


async def test_two_teams_never_mix(parlant):
    ada = Train(
        name="Ada",
        guidance=[GuidanceLine(category="other", title="Ada perk", text="Offer the ADA-ONLY discount.")],
        handoff_teams=["Ada Billing"],
    )
    bea = Train(
        name="Bea",
        guidance=[GuidanceLine(category="other", title="Bea perk", text="Mention BEA-ONLY free shipping.")],
        handoff_teams=["Bea Billing"],
    )
    ada_hit = Hit(article_id="1", title="Ada article", url="https://a.example.com/1", text="ADA-ARTICLE text", score=0.9)
    bea_hit = Hit(article_id="2", title="Bea article", url="https://b.example.com/2", text="BEA-ARTICLE text", score=0.9)
    knowledge = TeamKnowledge({"team-a": [ada_hit], "team-b": [bea_hit]})

    await answer(parlant, reply_request("Hello", team_id="team-a", train=ada), knowledge=knowledge)
    parlant.react.prompts.clear()
    await answer(parlant, reply_request("Hello", team_id="team-b", train=bea), knowledge=knowledge)

    team_b_prompts = "\n".join(parlant.react.prompts)
    for team_a_text in ("Ada", "ADA-ONLY", "ADA-ARTICLE", "Ada Billing"):
        assert team_a_text not in team_b_prompts
    for team_b_text in ("Bea", "BEA-ONLY", "BEA-ARTICLE", "Bea Billing"):
        assert team_b_text in team_b_prompts
    assert knowledge.searches == [("team-a", "Hello"), ("team-b", "Hello")]


def question_number(prompt: str) -> int:
    numbers = set(re.findall(r"Question (\d+)", prompt))
    assert len(numbers) == 1, f"one turn saw several questions: {numbers}"
    return int(numbers.pop())


async def test_ten_concurrent_turns_stay_separate(parlant):
    parlant.react.reply = lambda prompt: f"Answer to question {question_number(prompt)}"
    parlant.react.usage = lambda prompt: sonnet_usage(1000 + question_number(prompt), 100 + question_number(prompt))

    # The same customer of the same team asks ten questions at once.
    outs = await asyncio.gather(*(answer(parlant, reply_request(f"Question {number}")) for number in range(10)))

    for number, out in enumerate(outs):
        assert out["reply"] == f"Answer to question {number}"
        assert out["tokens"] == {"input_tokens": 1000 + number, "cached_input_tokens": 0, "output_tokens": 100 + number}
        expected = (Decimal(1000 + number) * 2 + Decimal(100 + number) * 10) / Decimal(1_000_000)
        assert out["cost_usd"] == f"{expected:.5f}"
    assert TURNS == {}
    sessions = await parlant.host.container[SessionStore].list_sessions()
    assert list(sessions.items) == []


async def test_new_train_takes_effect_next_turn(parlant):
    old = Train(guidance=[GuidanceLine(category="other", title="Greeting", text="Say OLD-RULE.")])
    new = Train(guidance=[GuidanceLine(category="other", title="Greeting", text="Say NEW-RULE.")])

    await answer(parlant, reply_request("Hi", train=old))
    assert "OLD-RULE" in parlant.react.prompts[-1]
    parlant.react.prompts.clear()
    await answer(parlant, reply_request("Hi", train=new))

    prompts = "\n".join(parlant.react.prompts)
    assert "NEW-RULE" in prompts
    assert "OLD-RULE" not in prompts


async def test_engine_failure_returns_502_and_next_turn_works(parlant, caplog):
    parlant.react.failing = True

    with caplog.at_level(logging.ERROR, logger="magpie_brain.parlant_engine"):
        with pytest.raises(HTTPException) as failure:
            await answer(parlant, reply_request())

    assert failure.value.status_code == 502
    assert failure.value.detail == "brain_engine_failed"
    assert "Parlant turn failed" in caplog.text
    assert "529 overloaded" in caplog.text
    assert TURNS == {}
    assert list((await parlant.host.container[SessionStore].list_sessions()).items) == []

    parlant.react.failing = False
    out = await answer(parlant, reply_request())
    assert out["reply"] == "FAKE REPLY"


async def test_unknown_model_costs_nothing_and_warns_once(parlant, caplog):
    parlant.react.usage = Usage(input_tokens=500, output_tokens=50, model_name="claude-mystery-9", requests=1)

    with caplog.at_level(logging.WARNING, logger="magpie_brain.parlant_engine"):
        first = await answer(parlant, reply_request())
        second = await answer(parlant, reply_request())

    assert first["cost_usd"] == second["cost_usd"] == "0.00000"
    assert first["tokens"] == {"input_tokens": 500, "cached_input_tokens": 0, "output_tokens": 50}
    assert caplog.text.count("No price for anthropic:claude-mystery-9") == 1


def test_parlant_usage_is_priced_like_anthropic_usage():
    # Parlant counts cached reads inside input_tokens and keeps cache writes as extra meters.
    usage = UsageInfo(
        input_tokens=1200,
        output_tokens=100,
        cached_input_tokens=200,
        extra={"cache_write_5m_input_tokens": 400, "cache_write_1h_input_tokens": 100},
    )

    # Haiku: 1,000 in at $0.1, 200 cached at $0.01, 100 out at $0.5, 400 written for 5 minutes at 1.25 x $0.1 and 100
    # written for an hour at 2 x $0.1, per million.
    dollars_per_million = (
        1000 * Decimal("0.1") + 200 * Decimal("0.01") + 100 * Decimal("0.5") + 400 * Decimal("0.125") + 100 * Decimal("0.2")
    )
    expected = dollars_per_million / Decimal(1_000_000)
    assert _parlant_cost("anthropic:claude-haiku-5-5", usage) == expected
    # A dated model id is priced as its model.
    assert _parlant_cost("anthropic:claude-haiku-5-5-20261001", usage) == expected


async def test_parlant_matched_rule_reaches_response(parlant):
    refunds = GuidanceLine(id="g-refunds", category="other", title="Refund timing", text="Give the refund timing.")

    out = await answer(parlant, reply_request("When do I get my money back?", train=Train(guidance=[refunds])))

    refund = next(entry for entry in out["matched"] if entry["id"] == "g-refunds")
    assert refund == {
        "id": "g-refunds",
        "title": "Refund timing",
        "kind": "policy",
        # The fake turn runs at the default effort, where a medium-weight policy is left to recall.
        "method": "quick",
        "selected": True,
        "rationale": "",
    }
    assert any(entry["kind"] == "core" and entry["id"] is None and entry["method"] == "code" for entry in out["matched"])


async def test_tool_results_use_plain_names(parlant_with_tool_review):
    parlant = parlant_with_tool_review
    parlant.react.calls = [("list_recent_charges", {}), ("propose_refund", {"charge_id": "pi_trial_maya_2"})]

    out = await answer(parlant, reply_request(train=Train()), stripe=FixtureStripe(FIXTURE))

    # The model called the _checked twin; the record keeps the plain name.
    assert "propose_refund_checked" in {name for offered in parlant.react.offered for name in offered}
    assert [result["name"] for result in out["tool_results"]] == ["list_recent_charges", "propose_refund"]
    proposed = out["tool_results"][1]
    assert proposed["arguments"] == {"charge_id": "pi_trial_maya_2"}
    assert proposed["result"]["proposal"]["charge_id"] == "pi_trial_maya_2"
    assert proposed["refused"] is False


async def test_parlant_usage_adds_up_to_cost(parlant):
    parlant.react.usage = sonnet_usage(1200, 100, cached_input_tokens=200)
    claude = ScriptedClaude([passed_review()])

    out = await answer(parlant, reply_request("How long do refunds take?"), claude=claude, review_model="claude-haiku-5-5")

    assert out["usage"] == [
        {"model": "claude-sonnet-5-5", "input_tokens": 1000, "cached_input_tokens": 200, "output_tokens": 100, "cost_usd": "0.00304"},
        {"model": "claude-haiku-5-5", "input_tokens": 1000, "cached_input_tokens": 0, "output_tokens": 100, "cost_usd": "0.00015"},
    ]
    assert sum(Decimal(entry["cost_usd"]) for entry in out["usage"]) == Decimal(out["cost_usd"])


async def test_parlant_usage_adds_up_to_cost_when_each_call_rounds(parlant):
    # Sonnet at 333 in and 7 out is $0.000736 a call, and the Haiku review $0.0000368: neither has 5 decimals.
    parlant.react.usage = sonnet_usage(333, 7)
    claude = OddClaude([passed_review()])

    out = await answer(parlant, reply_request("How long do refunds take?"), claude=claude, review_model="claude-haiku-5-5")

    sonnet, haiku = out["usage"]
    calls = Decimal(sonnet["output_tokens"]) / 7
    assert sonnet["cost_usd"] == f"{calls * Decimal('0.00074'):.5f}"
    assert haiku["cost_usd"] == "0.00004"
    assert sum(Decimal(entry["cost_usd"]) for entry in out["usage"]) == Decimal(out["cost_usd"])


def budgeted(request, spent, cap):
    return request.model_copy(update={"budget": Budget(spent_usd=Decimal(spent), cap_usd=Decimal(cap))})


async def test_parlant_budget_denial_returns_stopped(parlant):
    claude = ScriptedClaude([passed_review()])

    out = await answer(parlant, budgeted(reply_request(), "1.00", "1.00"), claude=claude, review_model="claude-haiku-5-5")

    assert set(out) == RESPONSE_KEYS
    assert out["reply"] is None
    assert out["stopped"] == "budget"
    assert out["check"] is None
    # The turn never reached the reply model, and the fact check didn't run.
    assert parlant.react.prompts == []
    assert claude.calls == []
    assert TURNS == {}
    assert BUDGETS == {}
    assert list((await parlant.host.container[SessionStore].list_sessions()).items) == []


async def test_parlant_budget_denial_then_engine_failure_still_stops_for_budget(parlant, monkeypatch, caplog):
    engine = parlant.host.container[CompassEngine]
    process = engine.process

    async def denied_then_failing(*args, **kwargs):
        await process(*args, **kwargs)
        raise RuntimeError("Parlant broke after the denial")

    monkeypatch.setattr(engine, "process", denied_then_failing)

    with caplog.at_level(logging.ERROR):
        out = await answer(parlant, budgeted(reply_request(), "1.00", "1.00"))

    assert out["reply"] is None
    assert out["stopped"] == "budget"
    assert out["cost_usd"] == "0.00000"
    assert "Parlant broke after the denial" in caplog.text
    assert BUDGETS == {}


async def test_parlant_budget_stop_mid_turn(parlant):
    parlant.react.calls = [("list_recent_charges", {})]
    parlant.react.usage = sonnet_usage(1000, 100)
    claude = ScriptedClaude([passed_review()])

    # The first Sonnet step costs $0.003 and takes the conversation from $0.998 to its $1.00 cap.
    out = await answer(
        parlant,
        budgeted(reply_request(), "0.998", "1.00"),
        stripe=FixtureStripe(FIXTURE),
        claude=claude,
        review_model="claude-haiku-5-5",
    )

    assert out["reply"] is None
    assert out["stopped"] == "budget"
    assert len(parlant.react.prompts) == 1
    assert claude.calls == []
    assert [result["name"] for result in out["tool_results"]] == ["list_recent_charges"]
    assert out["usage"][0]["model"] == "claude-sonnet-5-5"
    assert out["usage"][0]["cost_usd"] == "0.00300"
    assert BUDGETS == {}


async def test_parlant_no_budget_runs_as_before(parlant):
    parlant.react.usage = sonnet_usage(1000, 100)

    without = await answer(parlant, reply_request())
    under = await answer(parlant, budgeted(reply_request(), "0.50", "1.00"))

    for out in (without, under):
        assert out["reply"] == "FAKE REPLY"
        assert out["stopped"] is None
    assert without["cost_usd"] == under["cost_usd"]
    assert BUDGETS == {}


async def test_engine_failure_still_502(parlant):
    parlant.react.failing = True

    with pytest.raises(HTTPException) as failure:
        await answer(parlant, budgeted(reply_request(), "0.50", "1.00"))

    assert failure.value.status_code == 502
    assert BUDGETS == {}
