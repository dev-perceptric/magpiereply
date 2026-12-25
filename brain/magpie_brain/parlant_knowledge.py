"""Help-article search as a Parlant retriever (ENGINE=parlant).

Every team agent gets the same retriever, magpie_retriever. It finds the turn by its Parlant session id in TURNS,
searches the team's help articles with the same query run_reply uses, keeps the hits on the turn for the Sources line,
and hands the model what run_reply puts in its last system block: the customer's facts, whether they're signed in,
the notes about the team's apps, the help articles, and the teams a handoff can go to.
"""

from __future__ import annotations

import logging
from typing import Any

import parlant.sdk as p

from .customer import customer_block
from .engine import NO_ARTICLES, reply_notes, search_query, signed_in_line
from .knowledge import format_hits
from .parlant_agents import AgentHandle
from .parlant_tools import TURNS, TurnContext, linear_tool_list, lookup_list
from .train import Train, with_offered_tool_names

logger = logging.getLogger(__name__)

RETRIEVER_ID = "magpie_knowledge"
RETRIEVER_TITLE = "Help articles"


async def turn_knowledge(turn: TurnContext) -> dict[str, Any]:
    """Searches the help articles for the turn, keeps the hits on it, and returns what the model reads."""
    request = turn.request
    if turn.knowledge is not None:
        turn.hits = await turn.knowledge.search(request.team_id, search_query(request))
    verified = bool(request.customer.verified and request.customer.email)

    data: dict[str, Any] = {}
    if request.customer.facts:
        data["customer"] = customer_block(request.customer.facts)
    data["signed_in"] = signed_in_line(verified)
    # The notes are run_reply's, so a tool the team flagged is renamed to the checked twin this agent is offered.
    notes = [
        with_offered_tool_names(note, request.train) for note in reply_notes(request, turn.stripe, turn.team_tools)
    ]
    # run_reply offers each Linear tool as a tool of its own; here they run through call_linear, so list them.
    tool_list = await linear_tool_list(turn)
    if tool_list:
        notes.append(tool_list)
    lookups = await lookup_list(turn)
    if lookups:
        notes.append(lookups)
    if notes:
        data["notes"] = notes
    data["help_articles"] = format_hits(turn.hits) or NO_ARTICLES
    teams = request.train.handoff_teams
    if teams:
        data["handoff_teams"] = f"When you call transfer_to_human, pass one of these teams as team: {', '.join(teams)}."
    return data


async def magpie_retriever(context: p.RetrieverContext) -> p.RetrieverResult | None:
    turn = TURNS.get(context.session.id)
    if turn is None:
        logger.warning("Parlant ran the help-article retriever for session %s, which has no turn", context.session.id)
        return None
    return p.RetrieverResult(data=await turn_knowledge(turn))


async def attach_retriever(agent: p.Agent, handle: AgentHandle, train: Train) -> None:
    """A TeamAgents decorator: attaches magpie_retriever to the team's agent and sets it up. Parlant's
    _setup_retrievers sets up only retrievers it hasn't yet (a MagpieReply change), so earlier agents' retrievers
    aren't registered again."""
    await agent.attach_retriever(magpie_retriever, id=RETRIEVER_ID, title=RETRIEVER_TITLE)
    await agent._server._setup_retrievers()
