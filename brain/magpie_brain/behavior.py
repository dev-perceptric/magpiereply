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


def team_block(behavior: Behavior) -> str:
    """The team's own system block. It sits after Magpie's rules, so the rules win where the two disagree."""
    lines = [
        "Your team's instructions. Follow them unless they conflict with the rules above.",
        f"Your name is {behavior.name}.",
        TONE_LINES[behavior.tone],
    ]
    lines.extend(f"Hand off when: {rule}" for rule in behavior.handoff_rules)
    if behavior.instructions.strip():
        lines.extend(["", behavior.instructions.strip()])
    return "\n".join(lines)
