"""Websites: checks an address is a public one, then crawls it with Crawl4AI over plain HTTP (no browser).

The crawl stays on the site's own domain, keeps to HTML pages, respects robots.txt and stops at max_pages. Pages
that answer customers (help, shipping, returns, contact) are read first, so a big catalog can't use up the pages.
"""

from __future__ import annotations

import asyncio
import ipaddress
import re
import socket
from typing import Any
from urllib.parse import urlsplit

# Below this much text a filtered page is mostly menus, so the unfiltered text is used instead.
FIT_MIN_CHARS = 200
MAX_DEPTH = 3
# A slow site stops here with the pages it has, well before the agent service gives up waiting.
MAX_CRAWL_SECONDS = 10 * 60
# What Crawl4AI says when robots.txt doesn't allow a page.
ROBOTS_ERROR = "robots.txt"
# Matched against whole words of an address, in the languages most sites use.
KEY_PAGE = re.compile(
    r"(?<![a-z])(help|faqs?|questions|support|contact|about|shipping|delivery|returns?|refunds?|exchanges?|warranty|guarantee|"
    r"polic(y|ies)|terms|pricing|prices|plans|hours|locations?|stores?|size|sizing|payments?|billing|services|appointments?|booking|"
    r"ayuda|contacto|envios?|devoluciones|preguntas|precios|horarios|aide|livraison|retours?|tarifs|horaires|"
    r"hilfe|kontakt|versand|ruckgabe|rueckgabe|preise|oeffnungszeiten)(?![a-z])"
)
# One page per product, post or tag. There can be thousands, and they rarely say how the business works.
CATALOG_PAGE = re.compile(r"/(products?|collections?|categor(y|ies)|tags?|blogs?|news|posts?|authors?|search|cart|account|login)(/|$)")


class CrawlBlocked(ValueError):
    """The site's robots.txt asks robots to stay away from the address."""


class UnsafeUrl(ValueError):
    """An address Magpie won't read: not http(s), or not on the public internet."""


async def check_public_url(url: str) -> str:
    parts = urlsplit(url)
    if parts.scheme not in ("http", "https") or not parts.hostname:
        raise UnsafeUrl("Enter a website address that starts with https://")
    if parts.port not in (None, 80, 443):
        raise UnsafeUrl("Use a website on the normal web ports.")
    try:
        found = await asyncio.get_running_loop().getaddrinfo(parts.hostname, parts.port or 443, type=socket.SOCK_STREAM)
    except socket.gaierror as error:
        raise UnsafeUrl("That website couldn't be found.") from error
    addresses = {ipaddress.ip_address(row[4][0]) for row in found}
    if not addresses or not all(address.is_global for address in addresses):
        raise UnsafeUrl("That address isn't a public website.")
    return url


def clean_markdown(text: str) -> str:
    text = re.sub(r"<!--.*?-->", "", text, flags=re.DOTALL)
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def page_text(result: Any) -> str:
    markdown = result.markdown
    fit = (getattr(markdown, "fit_markdown", None) or "").strip()
    raw = (getattr(markdown, "raw_markdown", None) or "").strip()
    return clean_markdown(fit if len(fit) >= FIT_MIN_CHARS else raw)


def page_priority(url: str) -> float:
    """Higher is read sooner: pages that answer customers, then everything else, then the catalog and the blog."""
    path = urlsplit(url).path.lower()
    if CATALOG_PAGE.search(path):
        return 0.0
    return 1.0 if KEY_PAGE.search(path) else 0.5


async def crawl_website(url: str, max_pages: int) -> list[dict[str, Any]]:
    from crawl4ai import AsyncWebCrawler, CacheMode, CrawlerRunConfig, HTTPCrawlerConfig
    from crawl4ai.async_crawler_strategy import AsyncHTTPCrawlerStrategy
    from crawl4ai.content_filter_strategy import PruningContentFilterLXML
    from crawl4ai.deep_crawling import BestFirstCrawlingStrategy
    from crawl4ai.deep_crawling.filters import ContentTypeFilter, FilterChain
    from crawl4ai.deep_crawling.scorers import URLScorer
    from crawl4ai.markdown_generation_strategy import DefaultMarkdownGenerator

    class KeyPagesFirst(URLScorer):
        def _calculate_score(self, url: str) -> float:
            return page_priority(url)

    config = CrawlerRunConfig(
        deep_crawl_strategy=BestFirstCrawlingStrategy(
            max_depth=MAX_DEPTH,
            max_pages=max_pages,
            include_external=False,
            filter_chain=FilterChain([ContentTypeFilter(allowed_types=["text/html"])]),
            url_scorer=KeyPagesFirst(),
        ),
        markdown_generator=DefaultMarkdownGenerator(content_filter=PruningContentFilterLXML(), options={"ignore_links": True, "ignore_images": True}),
        cache_mode=CacheMode.BYPASS,
        check_robots_txt=True,
        # Pages come one by one, so a big site's HTML isn't all in memory at once.
        stream=True,
        page_timeout=30_000,
        verbose=False,
    )
    pages: list[dict[str, Any]] = []
    seen: set[str] = set()
    is_blocked = False
    try:
        async with (
            asyncio.timeout(MAX_CRAWL_SECONDS),
            AsyncWebCrawler(crawler_strategy=AsyncHTTPCrawlerStrategy(browser_config=HTTPCrawlerConfig())) as crawler,
        ):
            async for result in await crawler.arun(url, config=config):
                is_blocked = is_blocked or ROBOTS_ERROR in (result.error_message or "").lower()
                address = result.url.split("#")[0]
                if address in seen or not result.success or (result.status_code or 0) >= 400:
                    continue
                seen.add(address)
                text = page_text(result)
                if text:
                    pages.append({"url": address, "title": ((result.metadata or {}).get("title") or address).strip(), "markdown": text})
    except TimeoutError:
        # Key pages are read first, so what's missing is usually the catalog.
        if not pages:
            raise
    if is_blocked and not pages:
        raise CrawlBlocked("The site's robots.txt asks robots to stay out, so Magpie didn't read it. Allow this address there, then try again.")
    return pages
