"""Which rules Parlant matched in a turn, and how each was judged (ENGINE=parlant).

Parlant's Compass engine reports rule matching as tracer events: match.recall.* (the quick recall), match.rank.*
(the model's check), match.function.* (a code check) and, once the turn commits, rule.selected or rule.ruled_out.
RuleRecorder is one more tracer on the server's composite tracer that keeps those events per trace while a turn
records them, the way UsageLedger keeps usage.
"""

from __future__ import annotations

from contextlib import contextmanager
from typing import Collection, Iterator, Literal, Mapping, TypedDict

from parlant.core.tracer import AttributeValue, LocalTracer

RuleKind = Literal["policy", "observation", "core", "escalation", "procedure"]
MatchMethod = Literal["quick", "model", "code"]


class RuleRef(TypedDict):
    """What a Parlant rule is to the team: our Train item id (None for Magpie's core rules and hand-off lines), the
    team's own unfenced title, and its kind."""

    id: str | None
    title: str
    kind: RuleKind


RuleEvent = tuple[str, Mapping[str, AttributeValue]]

MATCH_METHODS: dict[str, MatchMethod] = {
    "match.recall.yes": "quick",
    "match.recall.no": "quick",
    "match.function.yes": "code",
    "match.function.no": "code",
    "match.rank.yes": "model",
    "match.rank.no": "model",
}
DECISIONS = {"rule.selected": True, "rule.ruled_out": False}
RECORDED = set(MATCH_METHODS) | set(DECISIONS)
# A stronger check overrides a weaker one: the model's verdict over a code check over the quick recall.
STRENGTH: dict[MatchMethod, int] = {"quick": 0, "code": 1, "model": 2}


class RuleRecorder(LocalTracer):
    """A tracer that keeps the rule events of the traces being recorded and drops everything else. It extends
    LocalTracer so it follows the trace id a CompositeTracer shares with its tracers."""

    def __init__(self) -> None:
        super().__init__()
        self._open: dict[str, list[RuleEvent]] = {}

    def add_event(self, name: str, attributes: Mapping[str, AttributeValue] = {}) -> None:
        if name not in RECORDED:
            return
        events = self._open.get(self.trace_id)
        if events is not None:
            events.append((name, dict(attributes)))

    @contextmanager
    def recording(self, trace_id: str) -> Iterator[list[RuleEvent]]:
        """The rule events Parlant reports under trace_id until the block ends. Recordings for the same trace id
        cannot nest: the inner one replaces the outer one's list, and the second exit raises KeyError."""
        events: list[RuleEvent] = []
        self._open[trace_id] = events
        try:
            yield events
        finally:
            del self._open[trace_id]

    def matched_for(self, trace_id: str, refs: Mapping[str, RuleRef], *, admitted: Collection[str]) -> list[dict]:
        """The matched rules of an open recording (see matched_rules). Call it inside the recording block."""
        return matched_rules(self._open.get(trace_id, []), refs, admitted=admitted)


def matched_rules(events: list[RuleEvent], refs: Mapping[str, RuleRef], *, admitted: Collection[str]) -> list[dict]:
    """One entry per known rule that reached a decision or that recall brought into the turn, in the order each first
    did. Parlant's recall-only rules (low effort or weight) join the turn through discovery and never get a decision
    event. Parlant also drops a recall admission that is excluded or whose dependencies are unmet, without an event,
    so a rule recalled yes with no decision counts as selected only when it is in admitted: the rule ids Parlant kept
    in the session's discovered set (compass.discovered_rule_ids). Otherwise it is left out.

    method comes from the strongest match event (quick when only a relationship brought the rule in), selected from
    the last decision, and rationale from the decision or, when that is empty, the model's reasoning. A rule the model
    ranked no is reported selected False from its ruled-out decision, even if Parlant keeps it as maybe-relevant."""
    admitted = set(admitted)
    order: dict[str, None] = {}
    methods: dict[str, MatchMethod] = {}
    reasoning: dict[str, str] = {}
    decisions: dict[str, tuple[bool, str]] = {}
    for name, attributes in events:
        rule_id = str(attributes.get("rule_id", ""))
        if rule_id not in refs:
            continue
        if name in DECISIONS:
            decisions[rule_id] = (DECISIONS[name], str(attributes.get("rationale", "") or ""))
            order.setdefault(rule_id)
            continue
        method = MATCH_METHODS[name]
        if rule_id not in methods or STRENGTH[method] > STRENGTH[methods[rule_id]]:
            methods[rule_id] = method
        if method == "model" and attributes.get("reasoning"):
            reasoning[rule_id] = str(attributes["reasoning"])
        if name == "match.recall.yes" and rule_id in admitted:
            order.setdefault(rule_id)

    matched = []
    for rule_id in order:
        ref = refs[rule_id]
        selected, rationale = decisions.get(rule_id, (True, ""))
        matched.append(
            {
                "id": ref["id"],
                "title": ref["title"],
                "kind": ref["kind"],
                "method": methods.get(rule_id, "quick"),
                "selected": selected,
                "rationale": rationale or reasoning.get(rule_id, ""),
            }
        )
    return matched
