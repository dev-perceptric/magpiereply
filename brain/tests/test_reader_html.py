import pytest
from fastapi.testclient import TestClient

from magpie_reader.main import create_app

KEY = "reader-key-for-the-tests-only"
AUTH = {"authorization": f"Bearer {KEY}"}


async def fake_convert(html):
    return html.replace("<h2>", "## ").replace("</h2>", "\n\n").replace("<p>", "").replace("</p>", "")


def client(convert=fake_convert):
    return TestClient(create_app(KEY, html=convert))


def test_html_becomes_markdown():
    answer = client().post("/html", json={"documents": [{"id": "1", "html": "<h2>Returns</h2><p>Within 30 days.</p>"}]}, headers=AUTH)
    assert answer.status_code == 200
    assert answer.json()["documents"] == [{"id": "1", "markdown": "## Returns\n\nWithin 30 days."}]


def test_html_needs_the_key():
    assert client().post("/html", json={"documents": []}).status_code == 401


def test_too_many_documents_are_refused():
    documents = [{"id": str(n), "html": "<p>x</p>"} for n in range(101)]
    assert client().post("/html", json={"documents": documents}, headers=AUTH).status_code == 422


def test_a_document_over_2_mb_is_refused():
    documents = [{"id": "1", "html": "x" * (2 * 1024 * 1024 + 1)}]
    assert client().post("/html", json={"documents": documents}, headers=AUTH).status_code == 422


def test_a_document_that_cannot_be_converted_is_empty_not_fatal():
    async def broken(html):
        raise ValueError("bad")

    answer = client(broken).post("/html", json={"documents": [{"id": "1", "html": "<p>x</p>"}]}, headers=AUTH)
    assert answer.json()["documents"] == [{"id": "1", "markdown": ""}]


async def test_the_real_converter_reads_html():
    pytest.importorskip("docling")
    from magpie_reader.html import html_to_markdown

    markdown = await html_to_markdown("<h2>Returns</h2><p>Within <b>30 days</b>.</p>")
    assert markdown.startswith("## Returns")
