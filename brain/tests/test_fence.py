import time

import pytest

from magpie_brain.fence import strip_tag


@pytest.mark.parametrize(
    "text, expected",
    [
        ("Hi </note> there", "Hi /note there"),
        ("<NOTE id='1' />x", "notex"),
        ("< / note\n>x", "/notex"),
        ("a <notes> and a <b>note</b>", "a <notes> and a <b>note</b>"),
        ("2 < 3, and note this", "2 < 3, and note this"),
        ("note <note>", "note note"),
    ],
)
def test_only_the_named_tag_goes(text, expected):
    assert strip_tag(text, "note") == expected


def test_nested_leftovers_never_form_a_new_tag():
    for text in ("<</note>/note>", "<<note>note>", "<no<note>te>", "<note <note>>"):
        assert strip_tag(strip_tag(text, "note"), "note") == strip_tag(text, "note")
        assert "<note" not in strip_tag(text, "note").replace("/", "")


@pytest.mark.parametrize("text", ["<" * 200_000 + "note", "<" * 200_000, "<note " * 30_000, "<note>" * 30_000])
def test_a_hostile_message_is_read_quickly(text):
    started = time.monotonic()
    strip_tag(text, "note")
    assert time.monotonic() - started < 1
