import asyncio
from contextlib import contextmanager

from magpie_brain.parlant_agents import TeamAgents
from magpie_brain.parlant_trace import RuleRecorder
from magpie_brain.train import GuidanceLine, ObservationModel, ProcedureModel, ProcedureStep, Train
from parlant.core.engines.compass.tracing import CompassTracer
from parlant.core.engines.compass.matching.rule_ranker import RuleRankSchema
from parlant.core.nlp.common import UsageInfo
from parlant.core.nlp.generation import SchematicGenerationResult
from parlant.core.nlp.generation_info import GenerationInfo
from parlant.core.tracer import CompositeTracer, LocalTracer, Tracer

from parlant_fakes import RankEveryRule

from test_parlant_agents import host  # noqa: F401  (fixture)
from test_parlant_engine import answer, parlant, reply_request  # noqa: F401  (fixture)

REFS = {
    "r-refunds": {"id": "line-refunds", "title": "Refunds", "kind": "policy"},
    "r-vip": {"id": "obs-vip", "title": "VIP customer", "kind": "observation"},
    "r-core": {"id": None, "title": "Rule 1: Facts", "kind": "core"},
}


def composite_with(recorder: RuleRecorder) -> CompositeTracer:
    return CompositeTracer([LocalTracer(), recorder])


def emit(tracer: Tracer, name: str, rule_id: str, **attributes) -> None:
    CompassTracer(tracer).event(name, {"rule_id": rule_id, "title": "ignored", **attributes})


def test_recall_only_rule_is_quick():
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        with recorder.recording(trace_id):
            emit(tracer, "match.recall.yes", "r-refunds", score=0.8)
            emit(tracer, "rule.selected", "r-refunds", rationale="")
            matched = recorder.matched_for(trace_id, REFS, admitted=REFS)

    assert matched == [
        {"id": "line-refunds", "title": "Refunds", "kind": "policy", "method": "quick", "selected": True, "rationale": ""}
    ]


def test_ranked_rule_is_model_with_reasoning():
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        with recorder.recording(trace_id):
            emit(tracer, "match.recall.yes", "r-vip", score=0.7)
            emit(tracer, "match.rank.yes", "r-vip", score=9, reasoning="The customer says they are a VIP.")
            emit(tracer, "rule.selected", "r-vip", rationale="")
            emit(tracer, "match.function.yes", "r-core")
            emit(tracer, "rule.selected", "r-core", rationale="")
            matched = recorder.matched_for(trace_id, REFS, admitted=REFS)

    assert matched == [
        {
            "id": "obs-vip",
            "title": "VIP customer",
            "kind": "observation",
            "method": "model",
            "selected": True,
            "rationale": "The customer says they are a VIP.",
        },
        {"id": None, "title": "Rule 1: Facts", "kind": "core", "method": "code", "selected": True, "rationale": ""},
    ]


def test_ruled_out_rule_is_not_selected():
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        with recorder.recording(trace_id):
            emit(tracer, "match.recall.yes", "r-refunds")
            emit(tracer, "match.rank.yes", "r-refunds", reasoning="Asks for money back.")
            emit(tracer, "rule.ruled_out", "r-refunds", rationale="Ruled out: excluded this turn by \"Greeting\".")
            # Recalled no and never decided: not listed.
            emit(tracer, "match.recall.no", "r-vip")
            matched = recorder.matched_for(trace_id, REFS, admitted=REFS)

    assert matched == [
        {
            "id": "line-refunds",
            "title": "Refunds",
            "kind": "policy",
            "method": "model",
            "selected": False,
            "rationale": "Ruled out: excluded this turn by \"Greeting\".",
        }
    ]


def test_recalled_rule_without_a_decision_is_selected():
    # Parlant's recall-only rules join the turn through discovery and never get a decision event.
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        with recorder.recording(trace_id):
            emit(tracer, "match.recall.yes", "r-vip", score=0.9)
            emit(tracer, "match.recall.yes", "r-refunds", score=0.9)
            emit(tracer, "match.rank.no", "r-refunds", reasoning="About shipping.")
            emit(tracer, "rule.ruled_out", "r-refunds", rationale="")
            matched = recorder.matched_for(trace_id, REFS, admitted=REFS)

    assert matched == [
        {"id": "obs-vip", "title": "VIP customer", "kind": "observation", "method": "quick", "selected": True, "rationale": ""},
        {"id": "line-refunds", "title": "Refunds", "kind": "policy", "method": "model", "selected": False, "rationale": "About shipping."},
    ]


def test_recalled_rule_outside_the_admitted_set_is_left_out():
    # Parlant drops a recall admission whose dependencies are unmet, or that a never_with link excludes, without
    # an event; only the session's discovered set says it was never used.
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        with recorder.recording(trace_id):
            emit(tracer, "match.recall.yes", "r-refunds", score=0.9)
            emit(tracer, "match.recall.yes", "r-vip", score=0.9)
            matched = recorder.matched_for(trace_id, REFS, admitted={"r-vip"})

    assert [(entry["id"], entry["selected"]) for entry in matched] == [("obs-vip", True)]


def test_unknown_rule_ids_are_skipped():
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        trace_id = tracer.trace_id
        with recorder.recording(trace_id):
            emit(tracer, "match.recall.yes", "r-tool-gate")
            emit(tracer, "rule.selected", "r-tool-gate", rationale="")
            emit(tracer, "rule.selected", "r-refunds", rationale="")
            matched = recorder.matched_for(trace_id, REFS, admitted=REFS)

    assert [entry["id"] for entry in matched] == ["line-refunds"]


def test_events_outside_a_recording_are_dropped():
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    with tracer.fresh_trace("turn"):
        emit(tracer, "rule.selected", "r-refunds", rationale="")
        trace_id = tracer.trace_id
    with recorder.recording(trace_id):
        assert recorder.matched_for(trace_id, REFS, admitted=REFS) == []
    assert recorder.matched_for(trace_id, REFS, admitted=REFS) == []


async def test_traces_do_not_mix():
    recorder = RuleRecorder()
    tracer = composite_with(recorder)
    results: dict[str, list] = {}

    async def turn(name: str, rule_id: str) -> None:
        with tracer.fresh_trace(name):
            trace_id = tracer.trace_id
            with recorder.recording(trace_id):
                emit(tracer, "match.recall.yes", rule_id)
                await asyncio.sleep(0)
                with tracer.span("nested"):
                    emit(tracer, "rule.selected", rule_id, rationale="")
                await asyncio.sleep(0)
                results[name] = recorder.matched_for(trace_id, REFS, admitted=REFS)

    await asyncio.gather(turn("a", "r-refunds"), turn("b", "r-vip"))

    assert [entry["id"] for entry in results["a"]] == ["line-refunds"]
    assert [entry["id"] for entry in results["b"]] == ["obs-vip"]


async def test_refs_map_team_ids(host):  # noqa: F811
    refunds = GuidanceLine(
        id="line-refunds", category="other", title="Refunds", text="Offer store credit first.", when="They want money back."
    )
    vip = ObservationModel(id="obs-vip", title="VIP <customer>", condition="The customer is a VIP.")
    procedure = ProcedureModel(
        id="refund", title="Refund a damaged order", steps=[ProcedureStep(id="1", kind="instruction", text="Ask for a photo.")]
    )
    agents = TeamAgents(host)
    handle = await agents.agent_for(
        "team-a",
        Train(
            name="Penny",
            guidance=[refunds],
            observations=[vip],
            procedures=[procedure],
            escalation_guidance=["Wholesale orders."],
        ),
        "chat",
    )

    refs = agents.rule_refs(handle.agent_id)
    by_title = {ref["title"]: ref for ref in refs.values()}
    assert by_title["Refunds"] == {"id": "line-refunds", "title": "Refunds", "kind": "policy"}
    assert by_title["When: Refunds"] == {"id": "line-refunds", "title": "When: Refunds", "kind": "observation"}
    # The team's own title, unfenced.
    assert by_title["VIP <customer>"] == {"id": "obs-vip", "title": "VIP <customer>", "kind": "observation"}
    assert by_title["Refund a damaged order"] == {"id": "refund", "title": "Refund a damaged order", "kind": "procedure"}
    assert by_title["Hand-off guidance 1"] == {"id": None, "title": "Hand-off guidance 1", "kind": "escalation"}
    core = [ref for ref in refs.values() if ref["kind"] == "core"]
    assert len(core) == 9
    assert all(ref["id"] is None and ref["title"].startswith("Rule ") for ref in core)
    # Keyed by Parlant rule id.
    policy_id = next(key for key, ref in refs.items() if ref["title"] == "Refunds")
    assert handle.guidance_ids[policy_id] == "line-refunds"
    assert agents.rule_refs("no-such-agent") == {}


async def test_host_tracer_feeds_the_recorder(parlant):  # noqa: F811
    refunds = GuidanceLine(id="g-refunds", category="other", title="Refund timing", text="Give the refund timing.")

    # The engine records the turn's rule events on the host's RuleRecorder and returns what matched.
    out = await answer(parlant, reply_request("When do I get my money back?", train=Train(guidance=[refunds])))

    matched = out["matched"]
    refund = next(entry for entry in matched if entry["id"] == "g-refunds")
    assert refund["kind"] == "policy"
    assert refund["selected"] is True
    # The fake turn runs at the default effort, where a medium-weight policy is left to recall.
    assert refund["method"] == "quick"
    assert any(entry["kind"] == "core" and entry["method"] == "code" for entry in matched)
    # Nothing stays open once the turn ends.
    assert parlant.host.rules._open == {}


async def test_policy_whose_when_did_not_match_is_not_listed(parlant, monkeypatch):  # noqa: F811
    # The policy's text resembles the message, so recall brings it in, but it depends on its When observation, which
    # the model ranks no. Parlant never uses the policy, so the turn must not list it as selected.
    async def rank_no(self, prompt, hints={}):
        return SchematicGenerationResult(
            content=RuleRankSchema(tldr="not about gift wrapping", s=0),
            info=GenerationInfo(schema_name="RuleRankSchema", model="fake-ranker", duration=0.0, usage=UsageInfo(0, 0)),
        )

    monkeypatch.setattr(RankEveryRule, "generate", rank_no)
    refunds = GuidanceLine(
        id="g-refunds",
        category="other",
        title="Refund timing",
        text="Give the refund timing when they ask about getting money back.",
        when="The customer wants gift wrapping for a wedding present.",
    )
    host = parlant.host
    events_seen: list = []
    recording = host.rules.recording

    @contextmanager
    def keeping(trace_id):
        with recording(trace_id) as events:
            yield events
            events_seen.extend(events)

    host.rules.recording = keeping
    out = await answer(parlant, reply_request("When do I get my money back?", train=Train(guidance=[refunds])))

    refs = parlant.agents.rule_refs(next(iter(parlant.agents._agents)))
    policy_id = next(key for key, ref in refs.items() if ref["title"] == "Refund timing")
    # The setup the test needs: recall said yes to the policy, and the turn made no decision on it.
    assert ("match.recall.yes", policy_id) in [(name, attrs.get("rule_id")) for name, attrs in events_seen]
    assert not [1 for name, attrs in events_seen if name.startswith("rule.") and attrs.get("rule_id") == policy_id]
    assert not [entry for entry in out["matched"] if entry["title"] == "Refund timing" and entry["selected"]]
