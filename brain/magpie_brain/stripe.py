"""Stripe for a verified customer: their recent charges, with duplicates, and their subscriptions and invoices.

Two backends give the same answers. "gateway" calls Stripe's MCP server through the team's
ContextForge bundle. "fixture" reads the trial's made-up customers, so the trial can run before
Stripe is connected. Nothing here moves money: refunds are only proposed.
"""

from __future__ import annotations

import json
import re
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, AsyncIterator, Awaitable, Callable, Protocol, Sequence

from fastmcp.client import Client
from fastmcp.client.transports import StreamableHttpTransport

# An app that stops answering costs one tool call, and the customer still gets a reply.
MCP_TIMEOUT_SECONDS = 20

DUPLICATE_WINDOW_SECONDS = 24 * 60 * 60
STAFF_APPROVAL_FROM_CENTS = 5000

# Stripe amounts are in a currency's smallest unit: whole yen, cents, or thousandths of a dinar. Every other currency
# has two decimals. ISK and UGX have no cents either, but Stripe still counts them in hundredths. Keep this in step
# with agent/src/actions/money.ts.
ZERO_DECIMAL = frozenset("bif clp djf gnf jpy kmf krw mga pyg rwf vnd vuv xaf xof xpf".split())
THREE_DECIMAL = frozenset("bhd jod kwd omr tnd".split())


def format_amount(minor: int, currency: str) -> str:
    code = currency.lower()
    decimals = 0 if code in ZERO_DECIMAL else 3 if code in THREE_DECIMAL else 2
    return f"{Decimal(minor).scaleb(-decimals):.{decimals}f} {code.upper()}"


@dataclass(frozen=True)
class Charge:
    id: str
    amount_cents: int
    currency: str
    created: int  # unix seconds
    description: str
    refunded: bool = False
    # Part of the charge was given back, or the customer's bank is disputing it: a person handles these.
    partly_refunded: bool = False
    disputed: bool = False

    @property
    def amount(self) -> str:
        return format_amount(self.amount_cents, self.currency)

    def as_dict(self) -> dict[str, Any]:
        return {
            "id": self.id,
            "amount": self.amount,
            "date": datetime.fromtimestamp(self.created, tz=timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
            "description": self.description,
            "refunded": self.refunded,
            **({"partly_refunded": True} if self.partly_refunded else {}),
            **({"disputed": True} if self.disputed else {}),
        }


@dataclass(frozen=True)
class Billing:
    """The customer's subscriptions and latest invoices, ready for the model to read."""

    subscriptions: list[dict[str, Any]]
    invoices: list[dict[str, Any]]


class StripeBackend(Protocol):
    async def charges_for(self, email: str) -> list[Charge]: ...

    async def billing_for(self, email: str) -> Billing: ...


def find_duplicates(charges: Sequence[Charge]) -> list[tuple[Charge, Charge]]:
    """Pairs of charges with the same amount, currency and description within 24 hours. The later one is the duplicate."""
    open_charges = [charge for charge in charges if not (charge.refunded or charge.partly_refunded or charge.disputed)]
    ordered = sorted(open_charges, key=lambda charge: charge.created)
    pairs: list[tuple[Charge, Charge]] = []
    used: set[str] = set()
    for index, first in enumerate(ordered):
        for second in ordered[index + 1 :]:
            if second.id in used or first.id in used:
                continue
            same = (first.amount_cents, first.currency, first.description) == (second.amount_cents, second.currency, second.description)
            if same and second.created - first.created <= DUPLICATE_WINDOW_SECONDS:
                pairs.append((first, second))
                used.add(second.id)
    return pairs


def approval_for(charge: Charge) -> str:
    return "staff_approves" if charge.amount_cents >= STAFF_APPROVAL_FROM_CENTS else "customer_confirms"


class FixtureStripe:
    def __init__(self, path: Path):
        rows = json.loads(path.read_text())
        self._charges = {
            customer["email"].lower(): [Charge(**charge) for charge in customer["charges"]] for customer in rows
        }

    async def charges_for(self, email: str) -> list[Charge]:
        return list(self._charges.get(email.lower(), []))

    async def billing_for(self, email: str) -> Billing:
        return Billing([], [])  # the trial's customers only have charges


def _tool_named(names: Sequence[str], wanted: str) -> str:
    """Gateways prefix tool names (for example "stripe-list-customers"); match on the ending."""
    wanted_key = re.sub(r"[^a-z]", "", wanted)
    for name in names:
        if re.sub(r"[^a-z]", "", name.lower()).endswith(wanted_key):
            return name
    raise LookupError(f"The gateway has no {wanted} tool. It has: {', '.join(names)}")


def _result_json(result: Any) -> Any:
    if result.structured_content:
        return result.structured_content
    for block in result.content:
        text = getattr(block, "text", None)
        if text:
            return json.loads(text)
    return None


def _rows(payload: Any) -> list[dict[str, Any]]:
    if isinstance(payload, list):
        return payload
    if isinstance(payload, dict):
        for key in ("data", "result", "results"):
            if isinstance(payload.get(key), list):
                return payload[key]
    return []


REDACTED = "[REDACTED]"


def _same_customer(customer: dict[str, Any], email: str) -> bool:
    """Stripe's email filter is an exact match on Stripe's side. Stripe's MCP server hides the email in its
    answer, so a hidden email from that filtered search is the customer we asked for; a visible one must match."""
    shown = str(customer.get("email") or "")
    return shown == REDACTED or shown.lower() == email.lower()


async def _account_arguments(client: Any, tools: Sequence[Any]) -> dict[str, Any]:
    """Stripe's MCP server wants the account and live or test mode with every read when its tool says so."""
    read_tool = next((tool for tool in tools if tool.name == "stripe_api_read"), None)
    if "stripe_context" not in ((read_tool.input_schema if read_tool else None) or {}).get("required", []):
        return {}
    listed = _result_json(await client.call_tool("list_available_accounts_or_orgs", {})) or {}
    accounts = listed.get("accounts") or []
    live = [account for account in accounts if account.get("livemode")]
    usable = live or accounts
    if len(usable) != 1:
        raise LookupError(f"The Stripe sign-in opens {len(usable)} accounts, so Magpie can't tell which one to read.")
    return {"stripe_context": usable[0]["stripe_context"], "livemode": bool(usable[0].get("livemode"))}


def _charge_from(intent: dict[str, Any]) -> Charge:
    """A PaymentIntent doesn't say whether it was refunded; its latest charge does."""
    latest = intent.get("latest_charge")
    charge = latest if isinstance(latest, dict) else intent
    refunded = bool(charge.get("refunded"))
    return Charge(
        id=intent["id"],
        amount_cents=int(intent.get("amount_received") or intent["amount"]),
        currency=intent.get("currency", "usd"),
        created=int(intent["created"]),
        description=intent.get("description") or "",
        refunded=refunded,
        partly_refunded=not refunded and bool(charge.get("amount_refunded")),
        disputed=bool(charge.get("disputed")),
    )


def _day(timestamp: Any) -> str | None:
    return datetime.fromtimestamp(int(timestamp), tz=timezone.utc).strftime("%Y-%m-%d") if timestamp else None


def _filled(row: dict[str, Any]) -> dict[str, Any]:
    return {key: value for key, value in row.items() if value not in (None, "", [])}


def _price_line(item: dict[str, Any]) -> str:
    price = item.get("price") or {}
    recurring = price.get("recurring") or {}
    count, interval = recurring.get("interval_count") or 1, recurring.get("interval") or "period"
    every = interval if count == 1 else f"{count} {interval}s"
    # Tiered and usage-based prices have no single amount.
    amount = "" if price.get("unit_amount") is None else f"{format_amount(price['unit_amount'], price.get('currency', 'usd'))} per {every}"
    return " ".join(part for part in (f"{item.get('quantity') or 1} x", price.get("nickname") or "", amount) if part)


def _subscription_from(row: dict[str, Any]) -> dict[str, Any]:
    items = (row.get("items") or {}).get("data") or []
    # Newer versions of Stripe's API keep the period on each item, older ones on the subscription.
    renews = row.get("current_period_end") or min((item["current_period_end"] for item in items if item.get("current_period_end")), default=None)
    cancels = row.get("cancel_at") or (renews if row.get("cancel_at_period_end") else None)
    has_ended = bool(row.get("ended_at"))
    return _filled(
        {
            "status": row.get("status"),
            "items": [_price_line(item) for item in items],
            "started": _day(row.get("start_date")),
            "trial_ends": _day(row.get("trial_end")) if row.get("status") == "trialing" else None,
            "renews": None if cancels or has_ended else _day(renews),
            "cancels_on": None if has_ended else _day(cancels),
            "ended": _day(row.get("ended_at")),
        }
    )


def _invoice_from(row: dict[str, Any]) -> dict[str, Any]:
    currency = row.get("currency", "usd")
    remaining = row.get("amount_remaining") if row.get("status") == "open" else None
    return _filled(
        {
            "number": row.get("number"),
            "date": _day(row.get("created")),
            "status": row.get("status"),
            "total": format_amount(int(row.get("total") or 0), currency),
            "still_to_pay": format_amount(int(remaining), currency) if remaining else None,
            "due": _day(row.get("due_date")),
            "next_payment_try": _day(row.get("next_payment_attempt")),
            "lines": [line["description"] for line in (row.get("lines") or {}).get("data") or [] if line.get("description")],
            "link": row.get("hosted_invoice_url"),
        }
    )


MAX_INVOICES = 10
Read = Callable[[str, str, dict[str, Any]], Awaitable[list[dict[str, Any]]]]


class GatewayStripe:
    def __init__(self, url: str, token: str):
        self._url = url
        self._token = token

    @asynccontextmanager
    async def _reading(self) -> AsyncIterator[Read]:
        transport = StreamableHttpTransport(self._url, headers={"authorization": f"Bearer {self._token}"})
        async with Client(transport, timeout=MCP_TIMEOUT_SECONDS) as client:
            tools = await client.list_tools()
            names = [tool.name for tool in tools]
            account = await _account_arguments(client, tools)

            async def read(operation: str, legacy_tool: str, parameters: dict[str, Any]) -> list[dict[str, Any]]:
                # Stripe's own MCP server has one generic read tool; older servers and gateways have one tool per list.
                if "stripe_api_read" in names:
                    call = await client.call_tool(
                        "stripe_api_read", {"stripe_api_operation_id": operation, "parameters": parameters, **account}
                    )
                else:
                    call = await client.call_tool(_tool_named(names, legacy_tool), parameters)
                return _rows(_result_json(call))

            yield read

    @staticmethod
    async def _customer_ids(read: Read, email: str) -> list[str]:
        customers = await read("GetCustomers", "list_customers", {"email": email, "limit": 10})
        # Never trust a loose match on someone else's account.
        return [customer["id"] for customer in customers if _same_customer(customer, email)]

    async def charges_for(self, email: str) -> list[Charge]:
        charges: list[Charge] = []
        async with self._reading() as read:
            for customer_id in await self._customer_ids(read, email):
                query = {"customer": customer_id, "limit": 20, "expand": ["data.latest_charge"]}
                for intent in await read("GetPaymentIntents", "list_payment_intents", query):
                    if intent.get("status") == "succeeded":
                        charges.append(_charge_from(intent))
        return charges

    async def billing_for(self, email: str) -> Billing:
        subscriptions: list[dict[str, Any]] = []
        invoices: list[dict[str, Any]] = []
        async with self._reading() as read:
            for customer_id in await self._customer_ids(read, email):
                subscriptions += await read("GetSubscriptions", "list_subscriptions", {"customer": customer_id, "status": "all", "limit": 10})
                invoices += await read("GetInvoices", "list_invoices", {"customer": customer_id, "limit": MAX_INVOICES})
        # A draft can still change, and the customer hasn't been sent it.
        sent = [invoice for invoice in invoices if invoice.get("status") != "draft"]
        latest = sorted(sent, key=lambda invoice: invoice.get("created") or 0, reverse=True)[:MAX_INVOICES]
        return Billing([_subscription_from(row) for row in subscriptions], [_invoice_from(row) for row in latest])
