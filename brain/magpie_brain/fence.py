"""One way to keep untrusted text inside a fence: tags with the fence's name are stripped until none is left."""

import re


def strip_tag(text: str, name: str) -> str:
    """Text without any <name ...> or </name ...> tag, whatever its case, spaces, attributes or self-closing slash.

    One pass can join leftovers into a new tag (<</name>> becomes </name>), so it repeats until nothing changes.
    """
    # The name must end at a word boundary, so <materialize> stays. Attributes and a self-closing slash go up to the next ">".
    pattern = re.compile(rf"<\s*(/?)\s*{re.escape(name)}(?![\w-])(?:[^>]*>)?", re.IGNORECASE)
    while True:
        stripped = pattern.sub(lambda match: f"{match.group(1)}{name}", text)
        if stripped == text:
            return text
        text = stripped
