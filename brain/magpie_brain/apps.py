"""A team's connected apps for one turn. The agent sends each app's MCP server and a fresh key with the request.

- Stripe holds customer data, so its lookups are coded in stripe.py and always use the verified customer's email.
- Linear holds the team's own issues, so its read-only tools (those the server marks readOnlyHint) are offered to the
  model as they are, under a "linear__" prefix. Tools that change anything are never offered.
- Shopify holds customer data, so its order lookup is coded in shopify.py and always uses the verified customer's
  email. The connection is the store's Admin GraphQL address and an Admin access token, not an MCP server.
- HubSpot and a team's own APIs hold customer data too. The agent reads those itself: it sends the names of the lookups
  and a pass it signed for this customer, and LookupTools asks it to run one. No key or email passes through here.
"""

from __future__ import annotations

import hashlib
import json
import logging
import time
from typing import Any, Literal

import httpx
from fastmcp.client import Client
from fastmcp.client.transports import StreamableHttpTransport
from pydantic import BaseModel, Field

from .shopify import GatewayShopify, ShopifyBackend
from .stripe import MCP_TIMEOUT_SECONDS, GatewayStripe, StripeBackend

logger = logging.getLogger(__name__)

TOOLS_CACHE_SECONDS = 600
MAX_TOOLS_PER_APP = 15
MAX_RESULT_CHARS = 4000
# HubSpot can take three calls in a row.
LOOKUP_TIMEOUT_SECONDS = 50

_tool_cache: dict[tuple[str, str], tuple[float, list[dict[str, Any]]]] = {}


class Connection(BaseModel):
    provider: Literal["stripe", "linear", "hubspot", "shopify"]
    url: str = Field(min_length=1)
    token: str = Field(min_length=1)


class Lookup(BaseModel):
    name: str = Field(pattern=r"^lookup__[a-z0-9_]{1,56}$")
    description: str = Field(min_length=1, max_length=1000)
    # The details the customer gives, such as an order number. Most lookups take none.
    input_schema: dict[str, Any] = Field(default_factory=lambda: {"type": "object", "properties": {}})
    # Not about one customer (the team's status page), so someone who isn't signed in gets it too.
    for_everyone: bool = False


class Lookups(BaseModel):
    """What the agent will look up about this turn's signed-in customer, and the pass that says who that is."""

    url: str = Field(min_length=1)
    token: str = Field(min_length=1)
    tools: list[Lookup] = Field(max_length=50)
    # Where the changes the customer asked for in this conversation stand, in the agent's words.
    open: list[str] = Field(default_factory=list, max_length=20)


def stripe_for(connections: list[Connection], default: StripeBackend | None) -> StripeBackend | None:
    """The team's own Stripe when it's connected; otherwise the brain's default (the trial's fixture, or none)."""
    for connection in connections:
        if connection.provider == "stripe":
            return GatewayStripe(connection.url, connection.token)
    return default


def shopify_for(connections: list[Connection]) -> ShopifyBackend | None:
    """The team's own Shopify store when it's connected. There is no default: order lookups need a real store."""
    for connection in connections:
        if connection.provider == "shopify":
            return GatewayShopify(connection.url, connection.token)
    return None


def _text_of(result: Any) -> str:
    if result.structured_content:
        return json.dumps(result.structured_content)
    return "\n".join(getattr(block, "text", "") for block in result.content if getattr(block, "text", ""))


class ReadOnlyTools:
    """An app's read-only MCP tools, offered to the model under the app's prefix."""

    def __init__(self, connection: Connection):
        self.connection = connection
        self.prefix = f"{connection.provider}__"

    def _transport(self) -> StreamableHttpTransport:
        return StreamableHttpTransport(self.connection.url, headers={"authorization": f"Bearer {self.connection.token}"})

    async def definitions(self) -> list[dict[str, Any]]:
        key = (self.connection.url, hashlib.sha256(self.connection.token.encode()).hexdigest())
        cached = _tool_cache.get(key)
        if cached and cached[0] > time.monotonic():
            return cached[1]
        try:
            async with Client(self._transport(), timeout=MCP_TIMEOUT_SECONDS) as client:
                listed = await client.list_tools()
        except Exception:  # The app is down or refuses the sign-in, in many shapes. Magpie answers without it.
            logger.exception("Couldn't list the tools of %s", self.connection.provider)
            return []
        definitions = []
        for tool in listed:
            annotations = getattr(tool, "annotations", None)
            if not (annotations and getattr(annotations, "read_only_hint", False)):
                continue
            definitions.append(
                {
                    "name": f"{self.prefix}{tool.name}"[:64],
                    "description": f"{self.connection.provider.title()}, read only: {tool.description or tool.name}"[:1000],
                    "input_schema": tool.input_schema or {"type": "object", "properties": {}},
                }
            )
            if len(definitions) >= MAX_TOOLS_PER_APP:
                break
        _tool_cache[key] = (time.monotonic() + TOOLS_CACHE_SECONDS, definitions)
        return definitions

    def owns(self, name: str) -> bool:
        return name.startswith(self.prefix)

    async def call(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        allowed = {definition["name"] for definition in await self.definitions()}
        if name not in allowed:
            return {"error": "not_allowed", "say": "That tool isn't available."}
        try:
            async with Client(self._transport(), timeout=MCP_TIMEOUT_SECONDS) as client:
                result = await client.call_tool(name.removeprefix(self.prefix), arguments, raise_on_error=False)
        except Exception:
            logger.exception("Couldn't call %s", name)
            return {"error": "tool_failed", "say": "Say you can't see that right now and offer a person."}
        text = _text_of(result)
        if getattr(result, "is_error", False):
            return {"error": "tool_failed", "detail": text[:300]}
        return {"result": text[:MAX_RESULT_CHARS]}


class LookupTools:
    """The agent's lookups about the signed-in customer, and changes for them. The pass says who that is, and the agent
    checks every detail, so the model can't pick whose record it reads."""

    def __init__(self, lookups: Lookups, transport: httpx.AsyncBaseTransport | None = None):
        self._lookups = lookups
        self._transport = transport
        self._names = {lookup.name for lookup in lookups.tools}

    async def definitions(self) -> list[dict[str, Any]]:
        return [
            {"name": lookup.name, "description": lookup.description, "input_schema": lookup.input_schema}
            for lookup in self._lookups.tools
        ]

    def owns(self, name: str) -> bool:
        return name in self._names

    async def call(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        failed = {"error": "lookup_failed", "say": "Say you can't see that right now and offer a person."}
        try:
            async with httpx.AsyncClient(timeout=LOOKUP_TIMEOUT_SECONDS, transport=self._transport) as client:
                headers = {"authorization": f"Bearer {self._lookups.token}"}
                response = await client.post(self._lookups.url, headers=headers, json={"tool": name, "details": arguments})
            answer = response.json()
        except (httpx.HTTPError, ValueError):
            return failed
        return answer if response.status_code == 200 and isinstance(answer, dict) else failed


PROPOSE_REFUND = "propose_refund"
CONFIRM_REFUND = "confirm_refund"
# The agent reads Stripe before it decides, and tries once more when that fails.
ACTION_TIMEOUT_SECONDS = 30


class Actions(BaseModel):
    """Where refunds are decided: the agent's address, a pass for this customer and turn, and what's already open."""

    url: str
    token: str
    # A question about a refund reached the customer, or they can still call one off.
    can_answer: bool = False
    # Where the customer's refunds in this conversation stand, in the agent's words.
    open: list[str] = Field(default_factory=list, max_length=20)


async def call_action(
    actions: Actions, name: str, arguments: dict[str, Any], transport: httpx.AsyncBaseTransport | None = None
) -> dict[str, Any]:
    """Runs propose_refund or confirm_refund at the agent, which decides and says what to tell the customer."""
    failed = {"error": "action_failed", "say": "Say you can't do that right now and offer a person."}
    if name == PROPOSE_REFUND:
        path, body = "propose", {"charge_id": str(arguments.get("charge_id") or "")}
    else:
        path, body = "answer", {"answer": str(arguments.get("answer") or "").lower()}
    try:
        async with httpx.AsyncClient(timeout=ACTION_TIMEOUT_SECONDS, transport=transport) as client:
            response = await client.post(f"{actions.url}/{path}", headers={"authorization": f"Bearer {actions.token}"}, json=body)
        answer = response.json()
    except (httpx.HTTPError, ValueError):
        return failed
    return answer if response.status_code == 200 and isinstance(answer, dict) else failed


# What a turn's extra tools can be: the team's own data, or lookups about the customer.
AppTools = ReadOnlyTools | LookupTools


def app_tools(connections: list[Connection], lookups: Lookups | None, verified: bool) -> list[AppTools]:
    """The turn's extra tools. Most lookups are about one person, so only someone who is signed in gets those."""
    if lookups and not verified:
        lookups = lookups.model_copy(update={"tools": [lookup for lookup in lookups.tools if lookup.for_everyone]})
    return [*team_data_tools(connections), *([LookupTools(lookups)] if lookups and lookups.tools else [])]


def team_data_tools(connections: list[Connection]) -> list[ReadOnlyTools]:
    """Apps whose data is the team's own (not one customer's), so their read-only tools can be offered as they are."""
    return [ReadOnlyTools(connection) for connection in connections if connection.provider == "linear"]
