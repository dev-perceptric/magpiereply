import json
from types import SimpleNamespace

import httpx
import pytest

from magpie_brain.apps import Connection, shopify_for
from magpie_brain.engine import Customer, Message, ReplyRequest, run_reply
from magpie_brain.knowledge import KnowledgeStore
from magpie_brain.shopify import GatewayShopify, Item, Order, ShopifyError, Tracking

STORE_URL = "https://maya-store.myshopify.com/admin/api/2026-10/graphql.json"


def order_node(name, email, **extra):
    return {
        "name": name,
        "createdAt": "2026-12-01T10:00:00Z",
        "email": email,
        "displayFinancialStatus": "PAID",
        "displayFulfillmentStatus": "FULFILLED",
        "totalPriceSet": {"shopMoney": {"amount": "54.0", "currencyCode": "USD"}},
        "lineItems": {"nodes": [{"title": "Blue mug", "quantity": 2}]},
        "fulfillments": [{"trackingInfo": [{"company": "UPS", "number": "1Z999", "url": "https://ups.example/1Z999"}]}],
        **extra,
    }


def store(answer, status=200, seen=None):
    """A Shopify Admin GraphQL endpoint that records each request and gives one fixed answer."""

    def handle(request):
        if seen is not None:
            seen.append(request)
        return httpx.Response(status, json=answer)

    return httpx.MockTransport(handle)


async def test_orders_for_uses_the_email_and_keeps_exact_matches():
    seen = []
    answer = {"data": {"orders": {"nodes": [
        order_node("#1042", "Maya.Chen@example.com"),
        order_node("#1041", "maya.chen@example.com.evil.test"),
        order_node("#1040", None),
    ]}}}
    shopify = GatewayShopify(STORE_URL, "shpat_team", transport=store(answer, seen=seen))

    orders = await shopify.orders_for("maya.chen@example.com")

    assert orders == [
        Order(
            name="#1042",
            created_at="2026-12-01T10:00:00Z",
            financial_status="PAID",
            fulfillment_status="FULFILLED",
            total="54.00 USD",
            items=(Item(title="Blue mug", quantity=2),),
            tracking=(Tracking(company="UPS", number="1Z999", url="https://ups.example/1Z999"),),
        )
    ]
    [request] = seen
    assert str(request.url) == STORE_URL
    assert request.headers["X-Shopify-Access-Token"] == "shpat_team"
    assert "authorization" not in request.headers
    body = json.loads(request.content)
    assert body["variables"] == {"query": 'email:"maya.chen@example.com"'}
    assert "orders(first: 10, query: $query, sortKey: CREATED_AT, reverse: true)" in body["query"]


async def test_quotes_and_backslashes_in_the_email_cannot_change_the_search():
    seen = []
    shopify = GatewayShopify(STORE_URL, "k", transport=store({"data": {"orders": {"nodes": []}}}, seen=seen))
    await shopify.orders_for('a"b\\c@example.com OR email:*')
    assert json.loads(seen[0].content)["variables"]["query"] == 'email:"a\\"b\\\\c@example.com OR email:*"'


async def test_throttled_answer_or_http_error_raises_a_shopify_error():
    throttled = {"errors": [{"message": "Throttled", "extensions": {"code": "THROTTLED"}}]}
    with pytest.raises(ShopifyError, match="THROTTLED"):
        await GatewayShopify(STORE_URL, "k", transport=store(throttled)).orders_for("maya.chen@example.com")
    with pytest.raises(ShopifyError, match="401"):
        await GatewayShopify(STORE_URL, "k", transport=store({"errors": "bad token"}, status=401)).orders_for("maya.chen@example.com")


def test_shopify_for_uses_the_turns_shopify_connection():
    assert shopify_for([]) is None
    assert shopify_for([Connection(provider="stripe", url="https://mcp.stripe.com", token="s")]) is None
    assert isinstance(shopify_for([Connection(provider="shopify", url=STORE_URL, token="t")]), GatewayShopify)


# Engine wiring


async def no_vectors(texts, input_type):
    return [[1.0] for _ in texts]


def block(kind, **fields):
    return SimpleNamespace(type=kind, model_dump=lambda: {"type": kind, **fields}, **fields)


class ScriptedClaude:
    def __init__(self, answers):
        self.answers = list(answers)
        self.calls = []
        self.messages = self

    async def create(self, **kwargs):
        self.calls.append(kwargs)
        return SimpleNamespace(
            content=self.answers.pop(0),
            stop_reason="end_turn",
            usage=SimpleNamespace(input_tokens=10, output_tokens=1, cache_read_input_tokens=0, cache_creation_input_tokens=0),
        )


@pytest.fixture
def knowledge(tmp_path):
    return KnowledgeStore(tmp_path, no_vectors)


def shopify_request(verified=True, email="maya.chen@example.com", connected=True):
    return ReplyRequest(
        team_id="t1",
        customer=Customer(id="9", name="Maya", email=email, verified=verified),
        history=[Message(role="customer", content="Where is my order?")],
        connections=[Connection(provider="shopify", url=STORE_URL, token="shpat_team")] if connected else [],
    )


def tool_names(claude):
    return [tool["name"] for tool in claude.calls[0]["tools"]]


async def test_no_tool_without_a_verified_email(knowledge):
    for req in [shopify_request(verified=False), shopify_request(email=None), shopify_request(connected=False)]:
        claude = ScriptedClaude([[block("text", text="Please sign in.\n\nSources: none")]])
        await run_reply(req, knowledge, None, claude, "claude-sonnet-5-5")
        assert "shopify_orders" not in tool_names(claude)

    claude = ScriptedClaude([[block("text", text="Let me look.\n\nSources: none")]])
    await run_reply(shopify_request(), knowledge, None, claude, "claude-sonnet-5-5")
    tool = next(tool for tool in claude.calls[0]["tools"] if tool["name"] == "shopify_orders")
    assert tool["input_schema"] == {"type": "object", "properties": {}}


async def test_tool_ignores_an_email_the_model_passes(knowledge, monkeypatch):
    seen = []
    answer = {"data": {"orders": {"nodes": [order_node("#1042", "maya.chen@example.com")]}}}
    monkeypatch.setattr(
        "magpie_brain.apps.GatewayShopify",
        lambda url, token: GatewayShopify(url, token, transport=store(answer, seen=seen)),
    )
    claude = ScriptedClaude([
        [block("tool_use", id="s1", name="shopify_orders", input={"email": "someone@else.test"})],
        [block("text", text="Order #1042 shipped with UPS.\n\nSources: none")],
    ])

    out = await run_reply(shopify_request(), knowledge, None, claude, "claude-sonnet-5-5")

    assert json.loads(seen[0].content)["variables"]["query"] == 'email:"maya.chen@example.com"'
    result = json.loads(claude.calls[-1]["messages"][2]["content"][0]["content"])
    assert result["orders"][0]["name"] == "#1042"
    assert result["orders"][0]["tracking"] == [{"company": "UPS", "number": "1Z999", "url": "https://ups.example/1Z999"}]
    assert out["tools"] == [{"name": "shopify_orders", "arguments": {"email": "someone@else.test"}, "refused": None}]


async def test_throttled_answer_is_a_tool_error_not_a_crash(knowledge, monkeypatch):
    throttled = {"errors": [{"message": "Throttled", "extensions": {"code": "THROTTLED"}}]}
    monkeypatch.setattr(
        "magpie_brain.apps.GatewayShopify",
        lambda url, token: GatewayShopify(url, token, transport=store(throttled)),
    )
    claude = ScriptedClaude([
        [block("tool_use", id="s1", name="shopify_orders", input={})],
        [block("text", text="I can't see your orders right now.\n\nSources: none")],
    ])

    out = await run_reply(shopify_request(), knowledge, None, claude, "claude-sonnet-5-5")

    assert out["tools"][0]["refused"] == "shopify_failed"
    assert out["reply"] == "I can't see your orders right now."


@pytest.mark.parametrize(
    "transport",
    [
        httpx.MockTransport(lambda request: httpx.Response(200, text="<html>Log in</html>")),
        httpx.MockTransport(lambda request: httpx.Response(302, headers={"location": "https://accounts.shopify.com"})),
        httpx.MockTransport(lambda request: httpx.Response(200, json={"data": None})),
        httpx.MockTransport(lambda request: httpx.Response(200, json={"data": {"orders": {"nodes": [
            order_node("#1042", "maya.chen@example.com", totalPriceSet={"shopMoney": {"amount": None, "currencyCode": "USD"}})
        ]}}})),
    ],
    ids=["html", "redirect", "null-data", "null-amount"],
)
async def test_an_unexpected_answer_is_a_tool_error_not_a_crash(knowledge, monkeypatch, transport):
    monkeypatch.setattr("magpie_brain.apps.GatewayShopify", lambda url, token: GatewayShopify(url, token, transport=transport))
    claude = ScriptedClaude([
        [block("tool_use", id="s1", name="shopify_orders", input={})],
        [block("text", text="I can't see your orders right now.\n\nSources: none")],
    ])

    out = await run_reply(shopify_request(), knowledge, None, claude, "claude-sonnet-5-5")

    assert out["tools"][0]["refused"] == "shopify_failed"
    assert out["reply"] == "I can't see your orders right now."


async def test_an_error_without_a_code_sends_a_generic_label_not_shopifys_text():
    answer = {"errors": [{"message": "Field 'secret_thing' doesn't exist on type 'Order'"}]}
    with pytest.raises(ShopifyError) as raised:
        await GatewayShopify(STORE_URL, "k", transport=store(answer)).orders_for("maya.chen@example.com")
    assert "secret_thing" not in str(raised.value)
    assert "UNKNOWN" in str(raised.value)
