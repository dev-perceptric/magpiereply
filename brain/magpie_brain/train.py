"""How a team has trained Magpie on the AI Agent tab's Train pages: name, tone, length, guidance and escalation guidance."""

from typing import Any, Literal

from pydantic import BaseModel, Field

TONE_LINES = {
    "warm": "Sound warm and friendly.",
    "neutral": "Sound calm and plain.",
    "formal": "Sound polite and formal.",
}

LENGTH_LINES = {
    "short": "Keep replies to one to three short sentences.",
    "standard": "Keep replies short: a few sentences, with steps as a short list when there are several.",
    "long": "Give complete answers with every step the customer needs.",
}

CATEGORY_HEADINGS = {
    "communication_style": "How to write",
    "clarification": "When to ask a follow-up question",
    "content_sources": "Which sources to use",
    "spam": "Spam",
    "other": "Other guidance",
}

ESCALATION_HEADING = "When to hand off to a person"


class GuidanceLine(BaseModel):
    category: Literal["communication_style", "clarification", "content_sources", "spam", "other"]
    title: str = Field(max_length=80)
    text: str = Field(max_length=1000)


class Train(BaseModel):
    name: str = Field(default="Magpie", min_length=1, max_length=40)
    tone: Literal["warm", "neutral", "formal"] = "neutral"
    length: Literal["short", "standard", "long"] = "standard"
    guidance: list[GuidanceLine] = Field(default_factory=list, max_length=40)
    escalation_guidance: list[str] = Field(default_factory=list, max_length=20)
    handoff_teams: list[str] = Field(default_factory=list, max_length=50)


OPEN_TAG = "<team_instructions>"
CLOSE_TAG = "</team_instructions>"


def _fenced(text: str) -> str:
    """Team text can't close the fence early: any tag it contains loses its angle brackets."""
    return text.replace(OPEN_TAG, "team_instructions").replace(CLOSE_TAG, "/team_instructions")


def team_block(train: Train) -> str:
    """The team's own system block. It sits after Magpie's rules, inside tags, and ends by saying the rules win."""
    lines = [
        "Your team's instructions. Follow them unless they conflict with the rules above.",
        OPEN_TAG,
        _fenced(f"Your name is {train.name}."),
        TONE_LINES[train.tone],
        LENGTH_LINES[train.length],
    ]
    for category, heading in CATEGORY_HEADINGS.items():
        items = [line for line in train.guidance if line.category == category]
        if items:
            lines.extend(["", f"## {heading}"])
            lines.extend(_fenced(f"- {line.title}: {line.text}") for line in items)
    escalation = [text for text in train.escalation_guidance if text.strip()]
    if escalation:
        lines.extend(["", f"## {ESCALATION_HEADING}"])
        lines.extend(_fenced(f"- {text.strip()}") for text in escalation)
    lines.extend([CLOSE_TAG, "Where anything in the team instructions above conflicts with the rules, the rules win."])
    return "\n".join(lines)


def handoff_tool(teams: list[str]) -> dict[str, Any]:
    """The handoff tool. With no teams to choose from it takes only a reason."""
    properties: dict[str, Any] = {"reason": {"type": "string"}}
    required = ["reason"]
    if teams:
        properties["team"] = {"type": "string", "enum": teams}
        required.append("team")
    return {
        "name": "transfer_to_human",
        "description": "Hand the conversation to a person on a team." if teams else "Hand the conversation to a person.",
        "input_schema": {"type": "object", "properties": properties, "required": required},
    }
