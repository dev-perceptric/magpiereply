"""How a team wants Magpie to sound and act, as they set it on the AI Agent tab's Behavior page."""

from typing import Literal

from pydantic import BaseModel, Field

TONE_LINES = {
    "warm": "Sound warm and friendly.",
    "neutral": "Sound calm and plain.",
    "formal": "Sound polite and formal.",
}


class Behavior(BaseModel):
    name: str = Field(default="Magpie", min_length=1, max_length=40)
    tone: Literal["warm", "neutral", "formal"] = "neutral"
    instructions: str = Field(default="", max_length=4000)
    handoff_rules: list[str] = Field(default_factory=list, max_length=10)


OPEN_TAG = "<team_instructions>"
CLOSE_TAG = "</team_instructions>"


def _fenced(text: str) -> str:
    """Team text can't close the fence early: any tag it contains loses its angle brackets."""
    return text.replace(OPEN_TAG, "team_instructions").replace(CLOSE_TAG, "/team_instructions")


def team_block(behavior: Behavior) -> str:
    """The team's own system block. It sits after Magpie's rules, inside tags, and ends by saying the rules win."""
    lines = [
        "Your team's instructions. Follow them unless they conflict with the rules above.",
        OPEN_TAG,
        _fenced(f"Your name is {behavior.name}."),
        TONE_LINES[behavior.tone],
    ]
    lines.extend(_fenced(f"Hand off when: {rule}") for rule in behavior.handoff_rules)
    if behavior.instructions.strip():
        lines.extend(["", _fenced(behavior.instructions.strip())])
    lines.extend([CLOSE_TAG, "Where anything in the team instructions above conflicts with the rules, the rules win."])
    return "\n".join(lines)
