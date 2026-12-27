"""Magpie's tools as Parlant tools (ENGINE=parlant), with identity locked to the request.

Parlant tools are shared by every agent on the server, so they hold no team or customer data. The turn runner puts a
TurnContext in TURNS under the turn's Parlant session id before the turn and removes it after; each tool finds it by
the session id Parlant hands it and runs the same code run_reply runs. The customer's email and whether they are
verified come from the request, never from what the model passes.

This module must not use `from __future__ import annotations`: Parlant reads the tools' annotations at runtime to find
the ToolContext parameter and the ToolResult return type.
"""

import ast
import json
import logging
from dataclasses import dataclass, field
from typing import Annotated, Any

import parlant.sdk as p

from .apps import AppTools, LookupTools, app_tools, shopify_for, stripe_for
from .engine import ReplyRequest, ToolLog, run_tool_call
from .knowledge import Hit, KnowledgeStore
from .parlant_agents import AgentHandle
from .shopify import ShopifyBackend
from .stripe import StripeBackend
from .train import CHECKED_SUFFIX, NEVER_CHECKED, START_PROCEDURE, HandoffKind, Train, offered_tool_name

logger = logging.getLogger(__name__)

TOOLS_CONDITION = "The customer asks about their account, charges, orders or a known problem."
TOOLS_TITLE = "Magpie's tools"
NO_TURN = {"error": "no_turn", "say": "Say a teammate will follow up."}
NOT_ALLOWED = {"error": "not_allowed", "say": "That tool isn't available."}


@dataclass(kw_only=True)
class TurnContext(ToolLog):
    """One /magpie/reply turn: the request and its apps, and what the tools did (the ToolLog fields)."""

    request: ReplyRequest
    stripe: StripeBackend | None
    shopify: ShopifyBackend | None
    team_tools: list[AppTools]
    # Where the help-article retriever searches; None searches nothing.
    knowledge: KnowledgeStore | None = None
    # The help articles the retriever found, for the reply's Sources line.
    hits: list[Hit] = field(default_factory=list)

    @classmethod
    def for_request(
        cls,
        request: ReplyRequest,
        default_stripe: StripeBackend | None,
        knowledge: KnowledgeStore | None = None,
    ) -> "TurnContext":
        """The request's apps, picked as run_reply picks them: orders only for a verified customer."""
        verified = bool(request.customer.verified and request.customer.email)
        return cls(
            request=request,
            stripe=stripe_for(request.connections, default_stripe),
            shopify=shopify_for(request.connections) if verified else None,
            team_tools=app_tools(request.connections, request.lookups, verified),
            knowledge=knowledge,
        )


# Parlant session id -> the turn running in it. Set and removed by the turn runner.
TURNS: dict[str, TurnContext] = {}


def _result(output: dict[str, Any]) -> p.ToolResult:
    """A handoff also switches the session to manual mode, after the reply."""
    control = {"mode": "manual"} if output.get("handoff") else None
    return p.ToolResult(data=dict(output), control=control)


def _turn_for(context: p.ToolContext) -> TurnContext | None:
    turn = TURNS.get(context.session_id)
    if turn is None:
        logger.warning("Parlant called a Magpie tool for session %s, which has no turn", context.session_id)
    return turn


async def _run(context: p.ToolContext, name: str, arguments: dict[str, Any]) -> p.ToolResult:
    turn = _turn_for(context)
    if turn is None:
        return _result(NO_TURN)
    output = await run_tool_call(name, arguments, turn.request, turn.stripe, turn.shopify, turn.team_tools, turn)
    return _result(output)


def _refuse(turn: TurnContext, name: str, arguments: dict[str, Any], output: dict[str, Any]) -> p.ToolResult:
    """Records a call the turn doesn't allow, as run_reply records a refused call."""
    return _result(turn.record(name, arguments, output, preview=turn.request.preview))


@p.tool
async def list_recent_charges(context: p.ToolContext) -> p.ToolResult:
    """The signed-in customer's recent charges, with any duplicates. Takes no input."""
    return await _run(context, "list_recent_charges", {})


@p.tool
async def stripe_billing(context: p.ToolContext) -> p.ToolResult:
    """The signed-in customer's subscriptions (plan, status, renewal or end date) and 10 latest invoices, each with a
    link to view or pay it. Takes no input."""
    return await _run(context, "stripe_billing", {})


@p.tool
async def propose_refund(context: p.ToolContext, charge_id: str) -> p.ToolResult:
    """Propose refunding a duplicate charge found in the customer's recent charges. Nothing is refunded yet."""
    return await _run(context, "propose_refund", {"charge_id": charge_id})


@p.tool
async def confirm_refund(
    context: p.ToolContext,
    answer: Annotated[str, p.ToolParameterOptions(description="yes when they clearly want the refund, no when they don't or changed their mind.")],
) -> p.ToolResult:
    """Record the customer's yes or no about a refund they were asked about. If their answer isn't clear, ask again
    instead."""
    return await _run(context, "confirm_refund", {"answer": answer})


@p.tool
async def shopify_orders(context: p.ToolContext) -> p.ToolResult:
    """The signed-in customer's 10 most recent orders from the store: status, total, items and tracking. Takes no
    input."""
    return await _run(context, "shopify_orders", {})


@p.tool
async def send_verification_code(context: p.ToolContext, email: str) -> p.ToolResult:
    """Email a 6-digit code to the address the customer gives, so they can prove it's theirs. Only for a customer
    who isn't signed in."""
    turn = _turn_for(context)
    if turn is None:
        return _result(NO_TURN)
    arguments = {"email": email}
    request = turn.request
    if not request.can_verify_email:
        return _refuse(
            turn,
            "send_verification_code",
            arguments,
            {"error": "not_available", "say": "Codes can't be emailed here. Ask the customer to sign in instead."},
        )
    if request.customer.verified and request.customer.email:
        return _refuse(
            turn,
            "send_verification_code",
            arguments,
            {"error": "already_verified", "say": "The customer is already signed in, so no code is needed."},
        )
    return await _run(context, "send_verification_code", arguments)


@p.tool
async def transfer_to_human(
    context: p.ToolContext, reason: str, team: str | None = None, kind: HandoffKind | None = None
) -> p.ToolResult:
    """Hand the conversation to a person. When your team hands off to named teams, pass the one that fits best as
    team; a wrong team gets the list back. Always pass kind, the main reason for the hand-off."""
    turn = _turn_for(context)
    if turn is None:
        return _result(NO_TURN)
    arguments: dict[str, Any] = {"reason": reason}
    if team is not None:
        arguments["team"] = team
    if kind is not None:
        arguments["kind"] = kind.value
    teams = turn.request.train.handoff_teams
    if teams and team not in teams:
        return _refuse(
            turn,
            "transfer_to_human",
            arguments,
            {"error": "unknown_team", "say": f"Call transfer_to_human again with team set to one of: {', '.join(teams)}."},
        )
    return await _run(context, "transfer_to_human", arguments)


@p.tool
async def start_procedure(context: p.ToolContext, procedure_id: str) -> p.ToolResult:
    """Start one of the team's procedures and get its steps. Call it before replying when the request matches one."""
    return await _run(context, START_PROCEDURE, {"procedure_id": procedure_id})


MAX_ARGUMENT_CHARS = 20_000


def _parse_arguments(text: str) -> dict[str, Any] | None:
    """The model is told to send a JSON object; Parlant turns an object it sends anyway into Python's repr."""
    if len(text) > MAX_ARGUMENT_CHARS:
        return None
    if not text.strip():
        return {}
    try:
        parsed = json.loads(text)
    except (json.JSONDecodeError, RecursionError, MemoryError):
        try:
            parsed = ast.literal_eval(text)
        except (ValueError, SyntaxError, RecursionError, MemoryError):
            return None
    except Exception:
        return None
    return parsed if isinstance(parsed, dict) else None


@p.tool
async def call_linear(
    context: p.ToolContext,
    name: str,
    arguments: Annotated[
        str, p.ToolParameterOptions(description="The Linear tool's arguments as a JSON object, like {\"query\": \"login\"}.")
    ] = "{}",
) -> p.ToolResult:
    """Run one of the team's read-only Linear tools by name, from the list of Linear tools you were given. Use it to
    check whether a problem the customer reports is known or fixed."""
    turn = _turn_for(context)
    if turn is None:
        return _result(NO_TURN)
    parsed = _parse_arguments(arguments)
    if parsed is None:
        return _refuse(
            turn, name, {"arguments": arguments[:200]}, {"error": "bad_arguments", "say": "Pass the arguments as a JSON object."}
        )
    # Only names a team app owns: anything else (Magpie's own tools included) is refused here.
    if not any(app.owns(name) for app in turn.team_tools if not isinstance(app, LookupTools)):
        return _refuse(turn, name, parsed, NOT_ALLOWED)
    return await _run(context, name, parsed)


@p.tool
async def call_lookup(
    context: p.ToolContext,
    name: str,
    details: Annotated[
        str, p.ToolParameterOptions(description="What the customer told you, as a JSON object, like {\"order_number\": \"A-1001\"}.")
    ] = "{}",
) -> p.ToolResult:
    """Look up the signed-in customer's own record, or ask the team to make a change for them, by its name from the
    list of lookups you were given."""
    turn = _turn_for(context)
    if turn is None:
        return _result(NO_TURN)
    parsed = _parse_arguments(details)
    if parsed is None:
        return _refuse(turn, name, {"details": details[:200]}, {"error": "bad_arguments", "say": "Pass the details as a JSON object."})
    if not any(app.owns(name) for app in turn.team_tools if isinstance(app, LookupTools)):
        return _refuse(turn, name, parsed, NOT_ALLOWED)
    return await _run(context, name, parsed)


async def linear_tool_list(turn: TurnContext) -> str:
    """The team's Linear tools by name, description and input, and how to run them; empty when the team has none."""
    lines: list[str] = []
    for app in turn.team_tools:
        if isinstance(app, LookupTools):
            continue
        for definition in await app.definitions():
            schema = json.dumps(definition["input_schema"])
            lines.append(f"- {definition['name']}: {definition['description']} Input: {schema}")
    if not lines:
        return ""
    call = offered_tool_name("call_linear", turn.request.train)
    header = f"Run one of these with {call}, passing its name and its input as a JSON object:"
    return "\n".join([header, *lines])


async def lookup_list(turn: TurnContext) -> str:
    """The lookups open to this customer and how to run them; empty when there are none."""
    lines = [
        f"- {definition['name']}: {definition['description']}" + (f" Details: {json.dumps(schema)}" if (schema := definition["input_schema"]["properties"]) else "")
        for app in turn.team_tools
        if isinstance(app, LookupTools)
        for definition in await app.definitions()
    ]
    return "\n".join(["Run one of these with call_lookup, passing its name and any details it needs:", *lines]) if lines else ""


# Parlant fixes `consequential` when @p.tool runs and shares one registry keyed by name, so a team's switch needs a
# second entry with its own name. The twin runs the same function, which records the Magpie name.
PLAIN_TOOLS: dict[str, p.ToolEntry] = {
    "list_recent_charges": list_recent_charges,
    "stripe_billing": stripe_billing,
    "propose_refund": propose_refund,
    "confirm_refund": confirm_refund,
    "shopify_orders": shopify_orders,
    "send_verification_code": send_verification_code,
    "transfer_to_human": transfer_to_human,
    "start_procedure": start_procedure,
    "call_linear": call_linear,
    "call_lookup": call_lookup,
}

# A second check never stands between a customer and a person, so transfer_to_human has no twin. Lookups read, or wait
# for a teammate's approval, so teams can't ask for one there either.
CHECKED_TOOLS: dict[str, p.ToolEntry] = {
    name: p.tool(name=name + CHECKED_SUFFIX, consequential=True)(entry.function)
    for name, entry in PLAIN_TOOLS.items()
    if name not in (NEVER_CHECKED, "call_lookup")
}

ALWAYS_ATTACHED = [
    "list_recent_charges",
    "stripe_billing",
    "propose_refund",
    "confirm_refund",
    "shopify_orders",
    "send_verification_code",
    "transfer_to_human",
    "call_linear",
    "call_lookup",
]


async def attach_tools(agent: p.Agent, handle: AgentHandle, train: Train) -> None:
    """A TeamAgents decorator: one always-on observation on the team's agent that carries every tool, the checked twin
    in place of the plain tool for each the team marked consequential. Each tool checks on every call whether the turn
    allows it, so attaching them all is safe."""
    names = [*ALWAYS_ATTACHED, START_PROCEDURE] if train.procedures else ALWAYS_ATTACHED
    tools = [CHECKED_TOOLS[name] if offered_tool_name(name, train) != name else PLAIN_TOOLS[name] for name in names]
    await agent.create_observation(
        condition=TOOLS_CONDITION,
        title=TOOLS_TITLE,
        tools=tools,
        evaluation_func=p.MATCH_ALWAYS,
    )
