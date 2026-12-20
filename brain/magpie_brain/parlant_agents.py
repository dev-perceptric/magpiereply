"""One Parlant agent per team, channel and version of the team's Train settings (ENGINE=parlant).

An agent is built the first time a request needs it and reused until the Train settings change: a publish changes the
settings' hash, so the next request builds a new agent. Magpie's own rules become always-on policies; the team's
guidance, escalation lines and procedures become policies Parlant matches per turn. Observations stay at Parlant's
default priority 0, which is harmless: a deprioritized rule still satisfies the policies that depend on it.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import re
from collections import OrderedDict
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import AsyncIterator, Awaitable, Callable, Literal, Sequence

import parlant.sdk as p
from parlant.core.agents import AgentStore
from parlant.core.engines.compass.matching.rule_discovery import RuleDiscoverer
from parlant.core.engines.compass.matching.rule_recaller import RuleRecaller
from parlant.core.engines.compass.preambles import PreambleConfigurationProvider
from parlant.core.engines.rule_evaluator_registry import RuleEvaluatorRegistry
from parlant.core.groups import GroupIds
from parlant.core.rule_tool_associations import RuleToolAssociationStore
from parlant.core.rules import RuleId, RuleStore
from parlant.core.services.training_service import TrainingService

from .engine import CHAT_STYLE, EMAIL_STYLE, INSTRUCTIONS, RULES
from .parlant_host import ParlantHost
from .parlant_trace import RuleRef
from .train import (
    CLOSE_TAG,
    LENGTH_LINES,
    NEEDS_HUMAN,
    OPEN_TAG,
    PROCEDURES_CLOSE_TAG,
    PROCEDURES_OPEN_TAG,
    START_PROCEDURE,
    TONE_LINES,
    ProcedureModel,
    ProcedureStep,
    Train,
    _fenced,
    _fenced_procedures,
    _step_line,
    guidance_that_can_apply,
    identity_lines,
    offered_tool_name,
    with_offered_tool_names,
)

logger = logging.getLogger(__name__)

Channel = Literal["chat", "email"]

MAX_AGENTS = 500
CORE_RULE_PRIORITY = 10
WEIGHTS = {"low": p.Weight.LOW, "medium": p.Weight.MEDIUM, "high": p.Weight.HIGH}
EFFORTS = {"low": p.Effort.LOW, "medium": p.Effort.MEDIUM, "high": p.Effort.HIGH}
# Never AUTO: that would bill every team for the moderation model.
MODERATION = {"off": p.Moderation.OFF, "on": p.Moderation.ON}
LINKS = {
    "needs": lambda source, target: source.depend_on(target),
    "overrides": lambda source, target: source.prioritize_over(target),
    "never_with": lambda source, target: source.exclude(target),
    "also_apply": lambda source, target: source.entail(target),
}
RULE_LINE = re.compile(r"^(\d+)\. (.+)$")


@dataclass(frozen=True)
class AgentHandle:
    agent_id: str
    # Parlant policy id -> the team's GuidanceLine.id, for the lines that have an id.
    guidance_ids: dict[str, str] = field(default_factory=dict)
    # Parlant rule id -> what the rule is to the team, for every observation and policy the build created.
    rule_refs: dict[str, RuleRef] = field(default_factory=dict)


# Runs once per build, after the policies exist and before they are indexed. Tools (Task 4) and the knowledge
# retriever (Task 5) attach this way.
AgentDecorator = Callable[[p.Agent, AgentHandle, Train], Awaitable[None]]


def agent_id_for(team_id: str, train: Train, channel: Channel) -> str:
    train_hash = hashlib.sha256(train.model_dump_json().encode()).hexdigest()
    return f"{team_id}:{channel}:{train_hash[:12]}"


def core_rules(train: Train) -> list[tuple[str, str]]:
    """Magpie's numbered RULES as (title, text): the title is the rule's number and the words before its colon. A tool
    the team flagged is named as the checked twin the agent is offered."""
    rules: list[tuple[str, str]] = []
    for line in RULES.splitlines()[1:]:
        match = RULE_LINE.match(line.strip())
        if not match:
            raise ValueError(f"RULES line is not numbered: {line!r}")
        number, text = match.groups()
        rules.append((f"Rule {number}: {text.split(':', 1)[0]}", with_offered_tool_names(text, train)))
    return rules


def agent_instructions(train: Train, channel: Channel) -> str:
    """INSTRUCTIONS (Sources line included), the channel style, and the team's name, tone and length, fenced like
    team_block. The team's guidance, escalation lines and procedures come as policies instead."""
    style = EMAIL_STYLE if channel == "email" else CHAT_STYLE
    rules_header = RULES.splitlines()[0]
    return "\n".join(
        [
            INSTRUCTIONS,
            style,
            "",
            f"Magpie's {rules_header[0].lower()}{rules_header[1:]} They come to you as policies titled "
            '"Rule 1" to "Rule 9".',
            "",
            "Your team's instructions. Follow them unless they conflict with the rules.",
            OPEN_TAG,
            _fenced(f"Your name is {train.name}."),
            *identity_lines(train),
            TONE_LINES[train.tone],
            LENGTH_LINES[train.length],
            CLOSE_TAG,
            "Your team's guidelines come to you as policies that start with a label like [G1]. When you follow one, "
            "name its label in your Sources line. Where anything your team wrote conflicts with the rules, the rules "
            "win.",
        ]
    )


def guidance_content(label: str, title: str, text: str) -> str:
    return "\n".join(
        [
            f"[{label}] Your team's guideline. Follow it unless it conflicts with the rules.",
            OPEN_TAG,
            _fenced(f"{title}: {text}"),
            CLOSE_TAG,
        ]
    )


def escalation_content(text: str) -> str:
    return "\n".join(
        [
            "Your team's hand-off guidance. When it applies, call transfer_to_human, picking the team that fits best "
            "from the tool's list when it has one.",
            OPEN_TAG,
            _fenced(text),
            CLOSE_TAG,
        ]
    )


def _mermaid_label(step: ProcedureStep) -> str:
    text = " ".join(_step_line(step).split())
    return _fenced_procedures(text).replace('"', "#quot;")


def _mermaid_node(node_id: str, step: ProcedureStep) -> str:
    label = _mermaid_label(step)
    if step.kind == "condition":
        return f'    {node_id}{{"{label}"}}'
    return f'    {node_id}["{label}"]'


def _mermaid_edge(source: str, target: str, label: str | None) -> str:
    if label:
        return f"    {source} -->|{label}| {target}"
    return f"    {source} --> {target}"


def _ends_the_procedure(step: ProcedureStep) -> bool:
    return step.kind in ("end", "hand_off")


def procedure_flowchart(procedure: ProcedureModel) -> str:
    """The steps as a mermaid flowchart. A condition is a decision whose yes/no branches rejoin the next step, unless
    a branch ends with an end or a hand-off. Branches go one level deep, as in procedure_steps."""
    nodes = ["flowchart TD"]
    edges: list[str] = []
    # (node, edge label) waiting to point at the next numbered step.
    open_ends: list[tuple[str, str | None]] = []
    for number, step in enumerate(procedure.steps, start=1):
        node_id = f"s{number}"
        nodes.append(_mermaid_node(node_id, step))
        edges.extend(_mermaid_edge(source, node_id, label) for source, label in open_ends)
        open_ends = []
        if step.kind != "condition":
            if not _ends_the_procedure(step):
                open_ends.append((node_id, None))
            continue
        for suffix, edge_label, branch in (("a", "yes", step.then), ("b", "no", step.otherwise)):
            if not branch:
                open_ends.append((node_id, edge_label))
                continue
            previous, label = node_id, edge_label
            for index, sub_step in enumerate(branch, start=1):
                sub_id = f"{node_id}{suffix}{index}"
                nodes.append(_mermaid_node(sub_id, sub_step))
                edges.append(_mermaid_edge(previous, sub_id, label))
                previous, label = sub_id, None
            if not _ends_the_procedure(branch[-1]):
                open_ends.append((previous, None))
    return "\n".join(nodes + edges)


def procedure_content(procedure: ProcedureModel, train: Train) -> str:
    """Magpie's own sentence first, then everything the team wrote (title, when, steps) inside the fence."""
    when = procedure.when.strip()
    team_lines = [_fenced_procedures(f"Title: {procedure.title}")]
    if when:
        team_lines.append(_fenced_procedures(f"Use it when: {when}"))
    # A team that flagged start_procedure gets its checked twin, so the text names the tool the model can call.
    start = offered_tool_name(START_PROCEDURE, train)
    lines = [
        f'Your team\'s procedure "{procedure.id}". When it applies, call {start} with procedure_id '
        f'"{procedure.id}" first, then follow these steps one at a time. The rules still win.',
        PROCEDURES_OPEN_TAG,
        *team_lines,
        procedure_flowchart(procedure),
        PROCEDURES_CLOSE_TAG,
    ]
    return "\n".join(lines)


@dataclass
class _IdLock:
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    users: int = 0


class TeamAgents:
    """Builds and remembers team agents. Holds no per-request state: only built agents and the locks of builds in
    progress."""

    def __init__(
        self,
        host: ParlantHost,
        *,
        decorators: Sequence[AgentDecorator] = (),
        max_agents: int = MAX_AGENTS,
    ) -> None:
        self._host = host
        self._decorators = list(decorators)
        self._max_agents = max_agents
        self._agents: OrderedDict[str, AgentHandle] = OrderedDict()
        self._locks: dict[str, _IdLock] = {}

    async def agent_for(self, team_id: str, train: Train, channel: Channel) -> AgentHandle:
        agent_id = agent_id_for(team_id, train, channel)
        async with self._holding(agent_id):
            handle = self._agents.get(agent_id)
            if handle is None:
                handle = await self._build(agent_id, train, channel)
                self._agents[agent_id] = handle
            self._agents.move_to_end(agent_id)
        await self._forget_beyond_limit()
        return handle

    @asynccontextmanager
    async def _holding(self, agent_id: str) -> AsyncIterator[None]:
        """One build (or forget) per agent id at a time. The lock is dropped once nobody holds or waits for it."""
        id_lock = self._locks.setdefault(agent_id, _IdLock())
        id_lock.users += 1
        try:
            async with id_lock.lock:
                yield
        finally:
            id_lock.users -= 1
            if id_lock.users == 0:
                del self._locks[agent_id]

    async def _build(self, agent_id: str, train: Train, channel: Channel) -> AgentHandle:
        server = self._host.server
        # Left over from a build or forget that failed halfway.
        if await server.find_agent(id=agent_id) is not None:
            await self._forget(agent_id)
        try:
            agent = await server.create_agent(
                name=_fenced(train.name),
                instructions=agent_instructions(train, channel),
                id=agent_id,
                output_mode=p.OutputMode.BLOCK,
                effort=EFFORTS[train.agent.effort],
                moderation=MODERATION[train.agent.moderation],
                message_review=train.agent.message_review,
                tool_review=train.agent.tool_review,
                preamble_config=p.PreambleConfiguration.discourage(),
                max_steps=train.agent.max_steps,
            )
            refs: dict[str, RuleRef] = {}
            guidance_ids = await self._create_policies(agent, train, refs)
            handle = AgentHandle(agent_id=agent_id, guidance_ids=guidance_ids, rule_refs=refs)
            for decorate in self._decorators:
                await decorate(agent, handle, train)
            await self._index(agent_id)
            # Trains the agent's rule recall now rather than on its first turn.
            await self._host.container[TrainingService].train_agent(agent.id)
        except BaseException:
            await self._forget(agent_id)
            raise
        return handle

    def rule_refs(self, agent_id: str) -> dict[str, RuleRef]:
        """The built agent's rules, keyed by Parlant rule id; empty for an agent that isn't built."""
        handle = self._agents.get(agent_id)
        return dict(handle.rule_refs) if handle is not None else {}

    async def _create_policies(self, agent: p.Agent, train: Train, refs: dict[str, RuleRef]) -> dict[str, str]:
        """Creates the team's rules and fills refs as each one is created. Returns guidance_ids."""

        def keep(rule: p.Rule, ref_id: str | None, title: str, kind: str) -> None:
            refs[str(rule.id)] = RuleRef(id=ref_id, title=title, kind=kind)  # type: ignore[typeddict-item]

        for term in train.glossary:
            await agent.create_term(
                name=_fenced(term.term),
                description=_fenced(term.meaning),
                synonyms=[_fenced(synonym) for synonym in term.synonyms],
            )

        replies = {}
        for reply in train.saved_replies:
            try:
                replies[reply.id] = await agent.create_canned_response(template=_fenced(reply.text))
            except ValueError as error:
                # Parlant reads a reply as a Jinja template; one it can't read is left out rather than failing the build.
                logger.warning("Skipped saved reply %s: %s", reply.id, error)
        replies_for_observation: dict[str, list] = {}
        for reply in train.saved_replies:
            if reply.id not in replies:
                continue
            for observation_id in reply.observation_ids:
                replies_for_observation.setdefault(observation_id, []).append(replies[reply.id])

        observations = {}
        for observation in train.observations:
            observations[observation.id] = await agent.create_observation(
                condition=_fenced(observation.condition),
                title=_fenced(observation.title),
                canned_responses=replies_for_observation.get(observation.id, []),
            )
            keep(observations[observation.id], observation.id, observation.title, "observation")

        for title, text in core_rules(train):
            core = await agent.create_policy(
                content=text,
                title=title,
                evaluation_func=p.MATCH_ALWAYS,
                priority=CORE_RULE_PRIORITY,
            )
            keep(core, None, title, "core")

        guidance_ids: dict[str, str] = {}
        policies: dict[str, p.Policy] = {}
        for number, line in guidance_that_can_apply(train):
            policy = await agent.create_policy(
                content=guidance_content(f"G{number}", line.title, line.text),
                title=_fenced(line.title),
                weight=WEIGHTS[line.weight],
                # Parlant does support a numeric priority, but Magpie ranks team policies only through "overrides" links; a
                # differing number would outprioritize some of them against the core rules.
                priority=CORE_RULE_PRIORITY,
                labels=line.labels,
                trigger_effort=p.Effort.HIGH if line.raise_effort else None,
                trigger_tool_review=line.review_tools,
                canned_responses=[replies[i] for i in line.saved_reply_ids if i in replies],
            )
            keep(policy, line.id, line.title, "policy")
            triggers = []
            if line.when.strip():
                when = await agent.create_observation(condition=_fenced(line.when), title=_fenced(f"When: {line.title}"))
                keep(when, line.id, f"When: {line.title}", "observation")
                triggers.append(when)
            triggers += [observations[i] for i in line.observation_ids if i in observations]
            if triggers:
                await policy.depend_on_any(*triggers)
            if line.id:
                guidance_ids[str(policy.id)] = line.id
                policies[line.id] = policy

        for line in train.guidance:
            source = policies.get(line.id or "")
            for link in line.links:
                target = policies.get(link.target)
                if source is None or target is None or target is source:
                    continue
                try:
                    await LINKS[link.kind](source, target)
                except (p.SDKError, ValueError) as error:
                    # Parlant refuses some combinations (a loop of exclusions or entailments, or needing and excluding
                    # the same policy). Leave that link out rather than failing the whole build.
                    logger.warning("Skipped %s link from %s to %s: %s", link.kind, line.id, link.target, error)

        escalation = [text.strip() for text in train.escalation_guidance if text.strip()]
        for number, text in enumerate(escalation, start=1):
            title = f"Hand-off guidance {number}"
            hand_off = await agent.create_policy(
                content=escalation_content(text),
                title=title,
                labels=[NEEDS_HUMAN],
                weight=p.Weight.HIGH,
                priority=CORE_RULE_PRIORITY,
            )
            keep(hand_off, None, title, "escalation")

        for procedure in train.procedures:
            procedure_policy = await agent.create_policy(
                content=procedure_content(procedure, train),
                title=_fenced_procedures(procedure.title),
                weight=p.Weight.HIGH,
                priority=CORE_RULE_PRIORITY,
            )
            keep(procedure_policy, procedure.id, procedure.title, "procedure")
        return guidance_ids

    async def _index(self, agent_id: str) -> None:
        """Indexes this agent's new policies only.

        Server._process_indexing_enrichment() reruns every indexing request the server has ever seen (they are never
        cleared) and stretches its progress bar to at least a second, so each new team would pay for all earlier ones.
        Here the agent's own requests are taken off the server's list, run, and their results applied.
        """
        server = self._host.server
        rules = await self._host.container[RuleStore].list_rules(groups=[GroupIds.for_agent_id(agent_id)])
        requests = [
            (rule.id, server._rule_indexing_requests.pop(rule.id))
            for rule in rules
            if rule.id in server._rule_indexing_requests
        ]
        results = await asyncio.gather(*(index(*arguments) for _, (arguments, index) in requests))
        await server._apply_indexing_results([(rule_id, result) for (rule_id, _), result in zip(requests, results)])

    async def _forget_beyond_limit(self) -> None:
        while len(self._agents) > self._max_agents:
            oldest = next(iter(self._agents))
            async with self._holding(oldest):
                # Someone may have used it while this waited for the lock.
                if len(self._agents) <= self._max_agents or next(iter(self._agents)) != oldest:
                    continue
                del self._agents[oldest]
                await self._forget(oldest)

    async def _forget(self, agent_id: str) -> None:
        """Removes the agent and everything Parlant keeps for it: its rules, their evaluators, tool links and pending
        indexing, its retrievers, its preamble setting and its trained recall frame."""
        server = self._host.server
        container = self._host.container
        rule_store = container[RuleStore]
        rules = await rule_store.list_rules(groups=[GroupIds.for_agent_id(agent_id)])
        rule_ids: set[RuleId] = {rule.id for rule in rules}

        associations = container[RuleToolAssociationStore]
        for association in await associations.list_associations():
            if association.rule_id in rule_ids:
                await associations.delete_association(association.id)

        evaluators = container[RuleEvaluatorRegistry]
        for rule_id in rule_ids:
            server._rule_indexing_requests.pop(rule_id, None)
            evaluators._registrations.pop(rule_id, None)
            await rule_store.delete_rule(rule_id)

        server._remove_retrievers(agent_id)
        container[PreambleConfigurationProvider].clear(agent_id)
        recaller = container[RuleDiscoverer]
        if isinstance(recaller, RuleRecaller):
            recaller._frames_by_agent.pop(agent_id, None)
        if await server.find_agent(id=agent_id) is not None:
            await container[AgentStore].delete_agent(agent_id)
