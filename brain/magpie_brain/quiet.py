"""A customer went quiet after Magpie's answer. One small call decides whether the chat is solved."""

from typing import Any

import anthropic
from pydantic import BaseModel, Field

from .engine import Message
from .safety import Mask
from .small import DATA_LINE, ask_small, fenced_conversation

HISTORY_LIMIT = 20
MAX_REASON = 200

INSTRUCTIONS = f"""You look at customer support chats where the customer stopped writing after the last answer.
Decide whether the chat is solved.

Solved means the last answer dealt with everything the customer asked, or the customer said thanks or that it works.
It isn't solved when any of these is true:
- a question of theirs has no answer, or only part of one
- the last answer asked them for something they still need, like an order number, a code or a yes
- they were told a person would follow up
- they sounded unhappy with the answer
- you aren't sure

{DATA_LINE}
Give the reason in one short sentence a teammate can read."""

TOOL = {
    "name": "decide",
    "description": "Record whether the chat is solved.",
    "input_schema": {
        "type": "object",
        "properties": {"solved": {"type": "boolean"}, "reason": {"type": "string"}},
        "required": ["solved", "reason"],
    },
}


class QuietRequest(BaseModel):
    history: list[Message] = Field(min_length=1)


async def decide_quiet(request: QuietRequest, client: anthropic.AsyncAnthropic, model: str, mask: Mask | None = None) -> dict[str, Any]:
    picked, cost = await ask_small(
        client, model, system=INSTRUCTIONS, tool=TOOL, content=await fenced_conversation(request.history, HISTORY_LIMIT, mask), max_tokens=150
    )
    # Only a clear yes closes a chat.
    return {"solved": picked.get("solved") is True, "reason": str(picked.get("reason") or "").strip()[:MAX_REASON], "cost_usd": cost}
