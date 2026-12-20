"""Shared pieces for AI drafting: the material a model reads, the forced propose_changes tool, and a check of what comes back.

Every AI result is a list of proposed changes. The agent service checks them again against its own schemas, so this
file only keeps the model on the rails: allowed sections and ops, ids that exist, and sources that point at real material.
"""

from __future__ import annotations

import asyncio
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Any, Literal

from pydantic import BaseModel, Field

from .engine import cost_of
from .knowledge import Piece
from .safety import Mask

OPEN_TAG = "<material>"
CLOSE_TAG = "</material>"
TOOL_NAME = "propose_changes"
MAX_MESSAGE_CHARS = 2000
MAX_CONVERSATION_CHARS = 3000
MAX_CONVERSATION_MESSAGES = 20
ITEM_SECTIONS = ("guidance", "observations", "saved_replies", "glossary", "escalation", "procedures")
TURN_REF = "t"


class PastConversation(BaseModel):
    id: int
    messages: list[dict[str, str]] = Field(default_factory=list, max_length=MAX_CONVERSATION_MESSAGES)


class AiTrain(BaseModel):
    """The draft values of the AI sections, as the agent's aiTrainFor sends them. Every field has a default."""

    basics: dict[str, Any] = Field(default_factory=dict)
    agent: dict[str, Any] = Field(default_factory=dict)
    guidance: list[dict[str, Any]] = Field(default_factory=list)
    observations: list[dict[str, Any]] = Field(default_factory=list)
    saved_replies: list[dict[str, Any]] = Field(default_factory=list)
    glossary: list[dict[str, Any]] = Field(default_factory=list)
    escalation: list[dict[str, Any]] = Field(default_factory=list)
    procedures: list[dict[str, Any]] = Field(default_factory=list)
    tests: list[dict[str, Any]] = Field(default_factory=list)


class MatchedGuideline(BaseModel):
    title: str
    selected: bool = False


class TurnContext(BaseModel):
    id: int
    conversation_id: int | None = None
    customer_message: str = ""
    reply: str = ""
    outcome: str = ""
    engine: str = ""
    matched: list[MatchedGuideline] = Field(default_factory=list)
    tools: list[str] = Field(default_factory=list)
    sources: list[str] = Field(default_factory=list)
    unsupported: list[str] = Field(default_factory=list)


class ProposedChange(BaseModel):
    """One change as the agent takes it. The model alone may also say op "clear" (every item of a section)."""

    section: str
    op: Literal["add", "update", "remove", "clear"]
    item_id: str | None = None
    value: Any = None
    reason: str = ""
    sources: list[Any] = Field(default_factory=list)
    conflicts_with: list[str] = Field(default_factory=list)


# --- Item schemas, with the agent's limits (agent/src/train/schemas.ts) -------------------------------------------------


def _string(max_length: int, **extra: Any) -> dict[str, Any]:
    return {"type": "string", "minLength": 1, "maxLength": max_length, **extra}


def _boolean() -> dict[str, Any]:
    return {"type": "boolean"}


def _step(kind_and_branches: bool = True) -> dict[str, Any]:
    properties: dict[str, Any] = {
        "id": {"type": "string", "pattern": "^[A-Za-z0-9_-]{1,40}$"},
        "kind": {"type": "string", "enum": ["instruction", "condition", "hand_off", "end"]},
        "text": {"type": "string", "maxLength": 500},
    }
    if kind_and_branches:
        branch = {"type": "array", "maxItems": 10, "items": _step(False)}
        properties["then"] = branch
        properties["otherwise"] = branch
    return {"type": "object", "properties": properties, "required": ["id", "kind", "text"]}


# A saved reply may not hold {{, {% or {#.
_NO_TEMPLATE = r"^(?!.*(\{\{|\{%|\{#))[\s\S]*$"

ITEM_SCHEMAS: dict[str, dict[str, Any]] = {
    "basics": {
        "type": "object",
        "properties": {
            "name": _string(40),
            "tone": {"type": "string", "enum": ["warm", "neutral", "formal"]},
            "length": {"type": "string", "enum": ["short", "standard", "long"]},
        },
    },
    "agent": {
        "type": "object",
        "properties": {"persona": {"type": "string", "maxLength": 500}, "company_summary": {"type": "string", "maxLength": 1000}},
    },
    "guidance": {
        "type": "object",
        "properties": {
            "category": {"type": "string", "enum": ["communication_style", "clarification", "content_sources", "spam", "other"]},
            "title": _string(80),
            "text": _string(1000),
            "enabled": _boolean(),
            "when": {"type": "string", "maxLength": 300},
            "weight": {"type": "string", "enum": ["low", "medium", "high"]},
        },
        "required": ["category", "title", "text"],
    },
    "observations": {
        "type": "object",
        "properties": {"title": _string(80), "condition": _string(300), "enabled": _boolean()},
        "required": ["title", "condition"],
    },
    "saved_replies": {
        "type": "object",
        "properties": {"text": _string(1000, pattern=_NO_TEMPLATE), "enabled": _boolean()},
        "required": ["text"],
    },
    "glossary": {
        "type": "object",
        "properties": {
            "term": _string(60),
            "meaning": _string(300),
            "synonyms": {"type": "array", "maxItems": 10, "items": _string(60)},
            "enabled": _boolean(),
        },
        "required": ["term", "meaning"],
    },
    "escalation": {
        "type": "object",
        "properties": {"text": _string(500), "enabled": _boolean()},
        "required": ["text"],
    },
    "procedures": {
        "type": "object",
        "properties": {
            "title": _string(80),
            "when": {"type": "string", "maxLength": 300},
            "steps": {"type": "array", "minItems": 1, "maxItems": 30, "items": _step()},
            "enabled": _boolean(),
        },
        "required": ["title", "when", "steps"],
    },
    "tests": {
        "type": "object",
        "properties": {"question": _string(500), "expected": _string(1000)},
        "required": ["question", "expected"],
    },
}


def change_tool(sections: Sequence[str], ops: Sequence[str]) -> dict[str, Any]:
    """The forced tool. Only the given sections and ops are offered; the builder passes all of its own, so its stages share one tool."""
    value_schemas = [ITEM_SCHEMAS[section] for section in sections if section in ITEM_SCHEMAS]
    change = {
        "type": "object",
        "properties": {
            "section": {"type": "string", "enum": list(sections)},
            "op": {"type": "string", "enum": list(ops)},
            "item_id": {"type": ["string", "null"], "description": "The id of the existing item to update or remove. Null for add."},
            "value": {"anyOf": value_schemas} if value_schemas else {"type": "object"},
            "reason": {"type": "string", "maxLength": 1000},
            "sources": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Labels of the material this change comes from, like k12 or c3.",
            },
            "conflicts_with": {
                "type": "array",
                "items": {"type": "string"},
                "description": "Ids of existing items this change may clash with.",
            },
        },
        "required": ["section", "op", "reason", "sources"],
    }
    return {
        "name": TOOL_NAME,
        "description": "Propose changes to the team's setup. Nothing changes until a person keeps it.",
        "input_schema": {"type": "object", "properties": {"changes": {"type": "array", "items": change}}, "required": ["changes"]},
    }


# --- Material -----------------------------------------------------------------------------------------------------------


def fenced_material(text: str) -> str:
    """Wrap text in the material fence. Any copy of the tags inside loses its angle brackets, so it can't close the fence early."""
    inner = text.replace(OPEN_TAG, "material").replace(CLOSE_TAG, "/material")
    return f"{OPEN_TAG}\n{inner}\n{CLOSE_TAG}"


def _clean(text: str) -> str:
    return text.replace(OPEN_TAG, "material").replace(CLOSE_TAG, "/material")


@dataclass
class Material:
    text: str = ""
    # label -> (title, url)
    articles: dict[str, tuple[str, str | None]] = field(default_factory=dict)
    # label -> conversation id
    conversations: dict[str, int] = field(default_factory=dict)


def _spread(pieces: list[Piece], budget: int) -> list[tuple[Piece, str]]:
    """Each article's first pieces before any article's later ones, until the budget is spent. Returns pieces cut to fit."""
    by_article: dict[str, list[Piece]] = {}
    for piece in pieces:
        by_article.setdefault(piece.article_id, []).append(piece)
    taken: dict[str, list[str]] = {}
    left = budget
    depth = 0
    while left > 0 and any(len(group) > depth for group in by_article.values()):
        for article_id, group in by_article.items():
            if left <= 0:
                break
            if len(group) > depth:
                text = group[depth].text[:left]
                if text:
                    taken.setdefault(article_id, []).append(text)
                    left -= len(text)
        depth += 1
    return [(by_article[article_id][0], "\n".join(texts)) for article_id, texts in taken.items()]


async def _conversation_text(conversation: PastConversation, mask: Mask | None) -> str:
    newest: list[dict[str, str]] = []
    size = 0
    for message in reversed(conversation.messages):
        newest.append(message)
        size += min(len(message.get("content", "")), MAX_MESSAGE_CHARS) + 12
        if size >= MAX_CONVERSATION_CHARS:
            break
    lines: list[str] = []
    for message in reversed(newest):
        content = message.get("content", "")[:MAX_MESSAGE_CHARS]
        if mask:
            content = await asyncio.to_thread(mask, content)
        lines.append(f"{message.get('role', 'customer')}: {content}")
    return "\n".join(lines)[-MAX_CONVERSATION_CHARS:]


async def material_from(
    pieces: list[Piece], conversations: list[PastConversation], knowledge_chars: int, mask: Mask | None
) -> Material:
    """The fenced text a model reads, plus what each label (k1, c1) stands for."""
    material = Material()
    parts: list[str] = []
    for number, (piece, text) in enumerate(_spread(pieces, knowledge_chars), start=1):
        label = f"k{number}"
        material.articles[label] = (piece.title, piece.url)
        header = f"[{label}] {piece.title}" + (f" ({piece.url})" if piece.url else "")
        parts.append(f"{_clean(header)}\n{_clean(text)}")
    for number, conversation in enumerate(conversations, start=1):
        label = f"c{number}"
        material.conversations[label] = conversation.id
        parts.append(f"[{label}] conversation\n{_clean(await _conversation_text(conversation, mask))}")
    material.text = fenced_material("\n\n".join(parts))
    return material


# --- What comes back ----------------------------------------------------------------------------------------------------


def _source(ref: Any, material: Material, turn: TurnContext | None) -> dict[str, Any] | None:
    if not isinstance(ref, str):
        return None
    base = {"title": "", "url": None, "conversation_id": None, "turn_id": None}
    if ref in material.articles:
        title, url = material.articles[ref]
        return {**base, "kind": "page", "title": title[:300], "url": url}
    if ref in material.conversations:
        conversation_id = material.conversations[ref]
        return {**base, "kind": "conversation", "title": f"Conversation {conversation_id}", "conversation_id": conversation_id}
    if ref == TURN_REF and turn is not None:
        return {**base, "kind": "turn", "title": f"Turn {turn.id}", "turn_id": turn.id}
    return None


def _ids(train: AiTrain, section: str) -> list[str]:
    items = getattr(train, section, None)
    if not isinstance(items, list):
        return []
    return [item["id"] for item in items if isinstance(item, dict) and isinstance(item.get("id"), str)]


def changes_from(
    tool_input: dict[str, Any],
    train: AiTrain,
    material: Material,
    turn: TurnContext | None,
    sections: Sequence[str] | None = None,
) -> list[dict[str, Any]]:
    """The model's proposals, kept only where they name a real section, a real item id and real sources.

    The agent service checks the values and the rules for each origin; this drops what can't point at anything.
    """
    raw = tool_input.get("changes") if isinstance(tool_input, dict) else None
    out: list[dict[str, Any]] = []
    for entry in raw if isinstance(raw, list) else []:
        if not isinstance(entry, dict):
            continue
        section, op = entry.get("section"), entry.get("op")
        if section not in ITEM_SCHEMAS or op not in ("add", "update", "remove", "clear"):
            continue
        if sections is not None and section not in sections:
            continue
        known = set(_ids(train, section))
        sources: list[dict[str, Any]] = []
        for ref in entry.get("sources") or []:
            source = _source(ref, material, turn)
            if source and source not in sources:
                sources.append(source)
        conflicts = [item for item in entry.get("conflicts_with") or [] if isinstance(item, str) and item in known]
        base = {"section": section, "reason": str(entry.get("reason") or ""), "sources": sources, "conflicts_with": conflicts}

        if op == "clear":
            if section in ITEM_SCHEMAS and section in ITEM_SECTIONS:
                out.extend({**base, "op": "remove", "item_id": item_id, "value": None, "conflicts_with": []} for item_id in _ids(train, section))
            continue
        if section in ("basics", "agent"):
            if op == "update":
                out.append({**base, "op": "update", "item_id": None, "value": entry.get("value")})
            continue
        if section == "tests":
            if op == "add":
                out.append({**base, "op": "add", "item_id": None, "value": entry.get("value")})
            continue
        if op == "add":
            out.append({**base, "op": "add", "item_id": None, "value": entry.get("value")})
        elif entry.get("item_id") in known:
            out.append({**base, "op": op, "item_id": entry["item_id"], "value": None if op == "remove" else entry.get("value")})
    return out


def usage_entry(model: str, usage: Any) -> dict[str, Any]:
    return {
        "model": model,
        "input_tokens": usage.input_tokens,
        "output_tokens": usage.output_tokens,
        "cost_usd": cost_text(model, usage),
    }


def cost_text(model: str, usage: Any) -> str:
    return f"{cost_of(model, usage):.5f}"
