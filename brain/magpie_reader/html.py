"""HTML to Markdown for imported articles, with Docling's HTML backend (no models, no OCR).

Imports send many small documents, so one converter is kept for the life of the process instead of starting a child
process for each. Docling is imported the first time it is needed.
"""

from __future__ import annotations

import asyncio
from io import BytesIO
from typing import Any

from .web import clean_markdown

_one_at_a_time = asyncio.Semaphore(1)
_converter: Any = None


def _convert(html: str) -> str:
    global _converter
    from docling.datamodel.base_models import DocumentStream, InputFormat
    from docling.document_converter import DocumentConverter

    if _converter is None:
        _converter = DocumentConverter(allowed_formats=[InputFormat.HTML])
    stream = DocumentStream(name="article.html", stream=BytesIO(html.encode("utf-8")))
    result = _converter.convert(stream, raises_on_error=False)
    if result.document is None:
        return ""
    return clean_markdown(result.document.export_to_markdown())


async def html_to_markdown(html: str) -> str:
    async with _one_at_a_time:
        return await asyncio.to_thread(_convert, html)
