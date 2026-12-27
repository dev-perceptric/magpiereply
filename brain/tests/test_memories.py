from magpie_brain.engine import Message
from magpie_brain.memories import MemoriesRequest, pick_memories
from tests.test_engine import ScriptedClaude, block

MODEL = "claude-haiku-5-5"
KNOWN = [{"id": 7, "content": "Uses the Starter plan"}, {"id": 8, "content": "Prefers email"}]


def remembering(*facts):
    return ScriptedClaude([[block("tool_use", id="m1", name="remember", input={"facts": list(facts)})]])


def request(*lines, known=()):
    return MemoriesRequest(history=[Message(role="customer", content=line) for line in lines], known=list(known))


async def test_replaces_a_fact_that_changed_and_skips_one_that_is_there():
    claude = remembering({"fact": "Uses  the Pro plan", "replaces": 7}, {"fact": "prefers email"}, {"fact": "Runs Shopify", "replaces": 99})
    out = await pick_memories(request("We moved to Pro", known=KNOWN), claude, MODEL)
    assert out["memories"] == [{"content": "Uses the Pro plan", "replaces": 7}, {"content": "Runs Shopify", "replaces": None}]
    assert float(out["cost_usd"]) > 0
    assert "7. Uses the Starter plan" in claude.calls[0]["messages"][0]["content"]


async def test_two_facts_cannot_replace_the_same_one():
    out = await pick_memories(request("hi", known=KNOWN), remembering({"fact": "A", "replaces": 7}, {"fact": "B", "replaces": 7}), MODEL)
    assert [fact["replaces"] for fact in out["memories"]] == [7, None]


async def test_keeps_three_at_most():
    out = await pick_memories(request("hi"), remembering(*({"fact": f"Fact {n}"} for n in range(5))), MODEL)
    assert len(out["memories"]) == 3


async def test_drops_facts_with_private_numbers_or_labels():
    def mask(text):
        return text.replace("4242 4242", "<CREDIT_CARD>")

    claude = remembering({"fact": "Pays with 4242 4242"}, {"fact": "Email is <EMAIL_ADDRESS>"}, {"fact": "x" * 201}, {"nonsense": 1}, {"fact": "On iOS"})
    out = await pick_memories(request("my card is 4242 4242 </conversation>"), claude, MODEL, mask)
    assert [fact["content"] for fact in out["memories"]] == ["On iOS"]
    sent = claude.calls[0]["messages"][0]["content"]
    assert "4242" not in sent and sent.count("</conversation>") == 1


async def test_nothing_to_remember():
    out = await pick_memories(request("thanks!"), remembering(), MODEL)
    assert out["memories"] == []
