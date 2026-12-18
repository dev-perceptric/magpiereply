"""Shopify for a verified customer: read their recent orders from the team's store.

The agent sends the store's Admin GraphQL address and an Admin access token with each turn (the team signs in to its
own store). Nothing here changes an order.
"""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal
from typing import Any, Protocol

import httpx

TIMEOUT_SECONDS = 15

# About 10 orders x (1 + 1 + 12 line items + 5 fulfillments with tracking) points, far under Shopify's 1,000 limit.
ORDERS_QUERY = """query Orders($query: String!) {
  orders(first: 10, query: $query, sortKey: CREATED_AT, reverse: true) {
    nodes {
      name
      createdAt
      email
      displayFinancialStatus
      displayFulfillmentStatus
      totalPriceSet { shopMoney { amount currencyCode } }
      lineItems(first: 10) { nodes { title quantity } }
      fulfillments(first: 5) { trackingInfo(first: 3) { company number url } }
    }
  }
}"""


class ShopifyError(Exception):
    """Shopify refused or failed the lookup (throttled, a bad token, a server error, a timeout)."""


@dataclass(frozen=True)
class Item:
    title: str
    quantity: int


@dataclass(frozen=True)
class Tracking:
    company: str | None
    number: str | None
    url: str | None


@dataclass(frozen=True)
class Order:
    name: str  # like "#1042"
    created_at: str
    financial_status: str | None
    fulfillment_status: str | None
    total: str  # like "54.00 USD"
    items: tuple[Item, ...]
    tracking: tuple[Tracking, ...]

    def as_dict(self) -> dict[str, Any]:
        return {
            "name": self.name,
            "date": self.created_at,
            "payment": self.financial_status,
            "fulfillment": self.fulfillment_status,
            "total": self.total,
            "items": [{"title": item.title, "quantity": item.quantity} for item in self.items],
            "tracking": [{"company": t.company, "number": t.number, "url": t.url} for t in self.tracking],
        }


class ShopifyBackend(Protocol):
    async def orders_for(self, email: str) -> list[Order]: ...


def email_search(email: str) -> str:
    """Shopify's search syntax for one exact email, quoted so the email can't add terms of its own."""
    quoted = email.replace("\\", "\\\\").replace('"', '\\"')
    return f'email:"{quoted}"'


def _order(node: dict[str, Any]) -> Order:
    money = node["totalPriceSet"]["shopMoney"]
    return Order(
        name=node["name"],
        created_at=node["createdAt"],
        financial_status=node.get("displayFinancialStatus"),
        fulfillment_status=node.get("displayFulfillmentStatus"),
        total=f"{Decimal(money['amount']):.2f} {money['currencyCode']}",
        items=tuple(Item(title=item["title"], quantity=int(item["quantity"])) for item in node["lineItems"]["nodes"]),
        tracking=tuple(
            Tracking(company=info.get("company"), number=info.get("number"), url=info.get("url"))
            for fulfillment in node.get("fulfillments") or []
            for info in fulfillment.get("trackingInfo") or []
        ),
    )


class GatewayShopify:
    def __init__(self, url: str, token: str, transport: httpx.AsyncBaseTransport | None = None):
        self._url = url
        self._token = token
        self._transport = transport

    async def orders_for(self, email: str) -> list[Order]:
        try:
            async with httpx.AsyncClient(timeout=TIMEOUT_SECONDS, transport=self._transport) as client:
                response = await client.post(
                    self._url,
                    headers={"X-Shopify-Access-Token": self._token},
                    json={"query": ORDERS_QUERY, "variables": {"query": email_search(email)}},
                )
        except httpx.HTTPError as error:
            raise ShopifyError(f"Shopify didn't answer: {error.__class__.__name__}") from error
        if response.status_code != 200:
            raise ShopifyError(f"Shopify answered HTTP {response.status_code}")
        try:
            payload = response.json()
            if payload.get("errors"):
                # Only Shopify's error codes reach the model, never its message text.
                codes = {str((error.get("extensions") or {}).get("code") or "UNKNOWN") for error in payload["errors"]}
                raise ShopifyError(f"Shopify answered with errors: {', '.join(sorted(codes))}")
            nodes = payload["data"]["orders"]["nodes"]
            # The search is Shopify's; only an exact match on the order's own email is this customer's order.
            return [_order(node) for node in nodes if str(node.get("email") or "").lower() == email.lower()]
        except (ValueError, KeyError, TypeError, AttributeError, ArithmeticError) as error:
            raise ShopifyError("Shopify answered something unexpected") from error
