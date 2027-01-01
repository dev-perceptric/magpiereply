"""One way to keep untrusted text inside a fence: tags with the fence's name are stripped until none is left."""

import re

# What may stand between "<" and the name.
OPENING = "</ \t\r\n\f\v\u00a0"
# A tag's attributes end at the next ">". One further away than this belongs to other text.
MAX_ATTRIBUTES = 500


def strip_tag(text: str, name: str) -> str:
    """Text without any <name ...> or </name ...> tag, whatever its case, spaces, attributes or self-closing slash.

    Dropping a tag can join its neighbors into a new one, so it repeats until nothing changes. It looks for the name first
    and back from there, because a search from every "<" takes seconds on a long run of them.
    """
    # The name must end at a word boundary, so <materialize> stays.
    pattern = re.compile(rf"{re.escape(name)}(?![\w-])", re.IGNORECASE)
    while True:
        stripped = _strip_once(text, name, pattern)
        if stripped == text:
            return text
        text = stripped


def _strip_once(text: str, name: str, pattern: re.Pattern[str]) -> str:
    kept: list[str] = []
    done = 0
    while match := pattern.search(text, done):
        before = text[done : match.start()]
        opening = before[len(before.rstrip(OPENING)) :]
        bracket = opening.find("<")
        if bracket < 0:
            kept.append(text[done : match.end()])
            done = match.end()
            continue
        kept.append(before[: len(before) - len(opening) + bracket])
        kept.append(f"/{name}" if "/" in opening[bracket:] else name)
        end = text.find(">", match.end(), match.end() + MAX_ATTRIBUTES)
        done = end + 1 if end >= 0 else match.end()
    kept.append(text[done:])
    return "".join(kept)
