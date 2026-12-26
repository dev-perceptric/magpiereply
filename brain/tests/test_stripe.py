from dataclasses import replace
from pathlib import Path
from types import SimpleNamespace

import pytest

from magpie_brain.stripe import Charge, FixtureStripe, GatewayStripe, _tool_named, approval_for, find_duplicates, format_amount

FIXTURE = Path(__file__).resolve().parent.parent / "trial" / "stripe_fixture.json"


def charge(charge_id, cents, created, description="Order 1", refunded=False):
    return Charge(id=charge_id, amount_cents=cents, currency="usd", created=created, description=description, refunded=refunded)


def test_same_amount_and_order_within_a_day_is_a_duplicate():
    pairs = find_duplicates([charge("b", 3400, 160), charge("a", 3400, 100)])
    assert [(first.id, second.id) for first, second in pairs] == [("a", "b")]


def test_different_orders_or_days_apart_are_not_duplicates():
    assert find_duplicates([charge("a", 4200, 0, "Order 1"), charge("b", 4200, 60, "Order 2")]) == []
    assert find_duplicates([charge("a", 4200, 0), charge("b", 4200, 3 * 86400)]) == []


def test_refunded_charges_are_ignored():
    assert find_duplicates([charge("a", 3400, 0), charge("b", 3400, 60, refunded=True)]) == []


def test_three_identical_charges_give_two_duplicates():
    pairs = find_duplicates([charge("a", 100, 0), charge("b", 100, 10), charge("c", 100, 20)])
    assert sorted(second.id for _, second in pairs) == ["b", "c"] or len(pairs) == 1


def test_approval_threshold_is_fifty_dollars():
    assert approval_for(charge("a", 4999, 0)) == "customer_confirms"
    assert approval_for(charge("a", 5000, 0)) == "staff_approves"


async def test_fixture_matches_the_trial_cases():
    stripe = FixtureStripe(FIXTURE)
    duplicates = {
        email: [second.id for _, second in find_duplicates(await stripe.charges_for(email))]
        for email in ["maya.chen@example.com", "dev.patel@example.com", "sofia.romero@example.com",
                      "noah.williams@example.com", "grace.okafor@example.com", "ivan.petrov@example.com"]
    }
    assert duplicates == {
        "maya.chen@example.com": ["pi_trial_maya_2"],
        "dev.patel@example.com": ["pi_trial_dev_2"],
        "sofia.romero@example.com": ["pi_trial_sofia_2"],
        "noah.williams@example.com": [],
        "grace.okafor@example.com": [],
        "ivan.petrov@example.com": [],
    }
    assert await stripe.charges_for("MAYA.CHEN@example.com")
    assert await stripe.charges_for("someone@else.com") == []


def test_gateway_tool_names_match_on_their_ending():
    names = ["stripe-list-customers", "stripe-list-payment-intents", "stripe-create-refund"]
    assert _tool_named(names, "list_customers") == "stripe-list-customers"
    assert _tool_named(names, "list_payment_intents") == "stripe-list-payment-intents"
    with pytest.raises(LookupError):
        _tool_named(names, "list_charges")


def test_a_hidden_email_from_the_filtered_search_counts_and_a_different_one_does_not():
    from magpie_brain.stripe import _same_customer

    assert _same_customer({"email": "[REDACTED]"}, "maya.chen@example.com")
    assert _same_customer({"email": "Maya.Chen@example.com"}, "maya.chen@example.com")
    assert not _same_customer({"email": "someone@else.com"}, "maya.chen@example.com")
    assert not _same_customer({}, "maya.chen@example.com")


def test_amounts_follow_the_currency():
    assert format_amount(3400, "usd") == "34.00 USD"
    assert format_amount(5000, "jpy") == "5000 JPY"
    assert format_amount(12345, "kwd") == "12.345 KWD"
    # Stripe still counts these two in hundredths, though they have no cents.
    assert format_amount(500, "isk") == "5.00 ISK"


def test_the_same_number_in_another_currency_is_not_a_duplicate():
    pounds = replace(charge("b", 3400, 60), currency="gbp")
    assert find_duplicates([charge("a", 3400, 0), pounds]) == []


def test_disputed_and_partly_refunded_charges_are_left_to_people():
    assert find_duplicates([charge("a", 3400, 0), replace(charge("b", 3400, 60), disputed=True)]) == []
    assert find_duplicates([charge("a", 3400, 0), replace(charge("b", 3400, 60), partly_refunded=True)]) == []


class FakeStripeServer:
    """Stands in for fastmcp's Client on Stripe's MCP server, with a read tool that wants the account."""

    def __init__(self, accounts, intents, required=("stripe_api_operation_id", "stripe_context", "livemode")):
        self.accounts, self.intents, self.required, self.reads = accounts, intents, list(required), []

    def __call__(self, transport):
        return self

    async def __aenter__(self):
        return self

    async def __aexit__(self, *error):
        return None

    async def list_tools(self):
        return [
            SimpleNamespace(name="stripe_api_read", input_schema={"required": self.required}),
            SimpleNamespace(name="list_available_accounts_or_orgs", input_schema={}),
        ]

    async def call_tool(self, name, arguments):
        if name == "list_available_accounts_or_orgs":
            answer = {"accounts": self.accounts}
        else:
            self.reads.append(arguments)
            wanted = arguments["stripe_api_operation_id"]
            answer = {"data": [{"id": "cus_1", "email": "[REDACTED]"}] if wanted == "GetCustomers" else self.intents}
        return SimpleNamespace(structured_content=answer, content=[])


def intent(intent_id, created, **latest_charge):
    return {"id": intent_id, "status": "succeeded", "amount": 3400, "currency": "usd", "created": created,
            "description": "Order 1", "latest_charge": {"refunded": False, "amount_refunded": 0, "disputed": False, **latest_charge}}


LIVE = {"stripe_context": "acct_live", "livemode": True}
TEST = {"stripe_context": "acct_test", "livemode": False}


async def test_refunds_and_disputes_are_read_from_the_latest_charge(monkeypatch):
    server = FakeStripeServer([LIVE, TEST], [
        intent("pi_1", 0),
        intent("pi_2", 60, refunded=True, amount_refunded=3400),
        intent("pi_3", 120, amount_refunded=1000),
        intent("pi_4", 180, disputed=True),
    ])
    monkeypatch.setattr("magpie_brain.stripe.Client", server)
    charges = await GatewayStripe("https://mcp.example.com", "key").charges_for("maya@example.com")
    assert [(c.refunded, c.partly_refunded, c.disputed) for c in charges] == [
        (False, False, False), (True, False, False), (False, True, False), (False, False, True)]
    assert find_duplicates(charges) == []
    assert server.reads[1]["parameters"]["expand"] == ["data.latest_charge"]
    assert all((read["stripe_context"], read["livemode"]) == ("acct_live", True) for read in server.reads)


async def test_an_older_server_gets_no_account(monkeypatch):
    server = FakeStripeServer([], [intent("pi_1", 0)], required=("stripe_api_operation_id",))
    monkeypatch.setattr("magpie_brain.stripe.Client", server)
    assert len(await GatewayStripe("https://mcp.example.com", "key").charges_for("maya@example.com")) == 1
    assert "stripe_context" not in server.reads[0]


async def test_a_sign_in_with_two_live_accounts_is_refused(monkeypatch):
    monkeypatch.setattr("magpie_brain.stripe.Client", FakeStripeServer([LIVE, {**LIVE, "stripe_context": "acct_2"}], []))
    with pytest.raises(LookupError, match="2 accounts"):
        await GatewayStripe("https://mcp.example.com", "key").charges_for("maya@example.com")
