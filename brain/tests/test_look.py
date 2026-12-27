import pytest
from pydantic import ValidationError

from magpie_brain.engine import Message
from magpie_brain.look import LookRequest, Picture, look_at
from tests.test_engine import ScriptedClaude, block

MODEL = "claude-sonnet-5-5"
PICTURE = Picture(media_type="image/jpeg", data="aGk=")
ASKED = [Message(role="customer", content="Why do I see this?")]


def describing(*pictures):
    return ScriptedClaude([[block("tool_use", id="l1", name="describe", input={"pictures": list(pictures)})]])


async def test_pictures_go_to_claude_before_the_words_around_them():
    claude = describing({"shows": " An error on the checkout page. ", "text": "Error 402"}, {"shows": "A cracked mug.", "text": ""})
    out = await look_at(LookRequest(pictures=[PICTURE, PICTURE], history=ASKED), claude, MODEL)
    assert out == {
        "pictures": [{"shows": "An error on the checkout page.", "text": "Error 402"}, {"shows": "A cracked mug.", "text": ""}],
        "cost_usd": "0.00300",
    }
    content = claude.calls[0]["messages"][0]["content"]
    assert [part["type"] for part in content] == ["image", "image", "text"]
    assert content[0]["source"] == {"type": "base64", "media_type": "image/jpeg", "data": "aGk="}
    assert "Why do I see this?" in content[2]["text"]


async def test_what_was_read_in_a_picture_is_masked():
    claude = describing({"shows": "A bank card.", "text": "4242 4242 4242 4242"})
    out = await look_at(LookRequest(pictures=[PICTURE]), claude, MODEL, mask=lambda text: text.replace("4242 4242 4242 4242", "<CREDIT_CARD>"))
    assert out["pictures"][0]["text"] == "<CREDIT_CARD>"


async def test_a_missing_description_is_an_error():
    with pytest.raises(ValueError):
        await look_at(LookRequest(pictures=[PICTURE, PICTURE]), describing({"shows": "A mug.", "text": ""}), MODEL)


def test_three_pictures_at_most_and_only_pictures():
    with pytest.raises(ValidationError):
        LookRequest(pictures=[PICTURE] * 4)
    with pytest.raises(ValidationError):
        Picture(media_type="application/pdf", data="aGk=")
