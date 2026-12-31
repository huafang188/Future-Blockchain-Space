#!/usr/bin/env python3
"""Collect blockchain and AI-compute news and publish a GitHub Release.

The release body keeps the human-readable digest and a machine-readable JSON
block.  The NEO Wallet news page reads the JSON block so every historical item
stays in the feed; items are never rewritten by the AI selector.
"""

from __future__ import annotations

import argparse
import calendar
import datetime as dt
import hashlib
import html
import json
import os
import re
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from difflib import SequenceMatcher

import certifi
from io import BytesIO
from typing import Any
from urllib.parse import urljoin, urlsplit, urlunsplit

import feedparser
import requests
from bs4 import BeautifulSoup
from gnews_decoder import decode as decode_google_news
from PIL import Image, ImageFile, ImageOps

GITHUB_API = "https://api.github.com"
DEFAULT_REPO = "huafang188/Future-Blockchain-Space"
DEFAULT_TAG_PREFIX = "news-"
DEFAULT_AI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/openai"
DEFAULT_AI_MODEL = "gemini-2.0-flash"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
        "(KHTML, like Gecko) Chrome/122.0 Safari/537.36 NEO-News/1.0"
    )
}
if not os.environ.get("SSL_CERT_FILE"):
    os.environ["SSL_CERT_FILE"] = certifi.where()

ImageFile.LOAD_TRUNCATED_IMAGES = True
Image.MAX_IMAGE_PIXELS = 40_000_000

MARKER_START = "NEO_NEWS_JSON_START"
MARKER_END = "NEO_NEWS_JSON_END"

FEEDS = [
    {
        "name": "Google News · AI compute",
        "url": "https://news.google.com/rss/search?q=AI+compute+OR+GPU+OR+data+center+OR+NVIDIA&hl=en-US&gl=US&ceid=US:en",
        "category": "ai",
        "language": "en",
        "limit": 12,
        "google": True,
    },
    {
        "name": "Google News · Blockchain",
        "url": "https://news.google.com/rss/search?q=bitcoin+OR+ethereum+OR+crypto+OR+blockchain&hl=en-US&gl=US&ceid=US:en",
        "category": "blockchain",
        "language": "en",
        "limit": 12,
        "google": True,
    },
    {
        "name": "Google News 中文 · 算力",
        "url": "https://news.google.com/rss/search?q=AI%E7%AE%97%E5%8A%9B+OR+%E5%A4%A7%E6%A8%A1%E5%9E%8B+OR+%E8%8A%AF%E7%89%87+OR+%E6%95%B0%E6%8D%AE%E4%B8%AD%E5%BF%83&hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
        "category": "ai",
        "language": "zh",
        "limit": 12,
        "google": True,
    },
    {
        "name": "Google News 中文 · 区块链",
        "url": "https://news.google.com/rss/search?q=%E5%8C%BA%E5%9D%97%E9%93%BE+OR+%E5%8A%A0%E5%AF%86%E8%B4%A7%E5%B8%81+OR+%E6%AF%94%E7%89%B9%E5%B8%81&hl=zh-CN&gl=CN&ceid=CN:zh-Hans",
        "category": "blockchain",
        "language": "zh",
        "limit": 12,
        "google": True,
    },
    {
        "name": "CoinDesk",
        "url": "https://www.coindesk.com/arc/outboundfeeds/rss/",
        "category": "blockchain",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "Cointelegraph",
        "url": "https://cointelegraph.com/rss",
        "category": "blockchain",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "The Block",
        "url": "https://www.theblock.co/rss.xml",
        "category": "blockchain",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "Decrypt",
        "url": "https://decrypt.co/feed",
        "category": "blockchain",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "Blockworks",
        "url": "https://blockworks.co/feed",
        "category": "blockchain",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "VentureBeat AI",
        "url": "https://venturebeat.com/category/ai/feed/",
        "category": "ai",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "The Decoder",
        "url": "https://the-decoder.com/feed/",
        "category": "ai",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "Unite.AI",
        "url": "https://www.unite.ai/feed/",
        "category": "ai",
        "language": "en",
        "limit": 10,
    },
    {
        "name": "MarkTechPost",
        "url": "https://www.marktechpost.com/feed/",
        "category": "ai",
        "language": "en",
        "limit": 10,
    },
]

TELEGRAM_SOURCES = [
    {"name": "金色财经快讯", "channel": "jinseBTC", "category": "blockchain", "language": "zh", "limit": 12, "require_keyword": True},
    {"name": "金色财经精选", "channel": "jinse2017", "category": "blockchain", "language": "zh", "limit": 12, "require_keyword": True},
    {"name": "链上追踪", "channel": "ai_9684xtpa", "category": "blockchain", "language": "zh", "limit": 10, "require_keyword": True},
    {"name": "Hacker News 中文", "channel": "hackernewscn", "category": "ai", "language": "zh", "limit": 10, "require_keyword": True},
]

AI_KEYWORDS = (
    "ai", "artificial intelligence", "gpu", "compute", "computing", "depin",
    "nvidia", "amd", "openai", "anthropic", "deepseek", "llm", "language model",
    "cloud", "data center", "datacenter", "chip", "chips", "hbm", "training",
    "inference", "agent", "agents", "超级算力", "算力", "人工智能", "大模型",
    "显卡", "芯片", "英伟达", "数据中心", "云计算", "智能体", "推理", "训练",
    "量子计算", "液冷",
)
BLOCKCHAIN_KEYWORDS = (
    "bitcoin", "btc", "ethereum", "eth", "crypto", "blockchain", "web3",
    "defi", "nft", "stablecoin", "token", "wallet", "chain", "solana",
    "binance", "coinbase", "mining", "hashrate", "staking", "etf",
    "比特币", "以太坊", "区块链", "加密货币", "数字货币", "稳定币", "钱包",
    "交易所", "挖矿", "矿机", "质押", "链上", "公链",
)


def env(name: str, default: str = "") -> str:
    return str(os.environ.get(name, default)).strip()


def beijing_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=8)))


def iso_utc(value: dt.datetime) -> str:
    return value.astimezone(dt.timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def clean_text(value: Any) -> str:
    if value is None:
        return ""
    text = BeautifulSoup(str(value), "html.parser").get_text(" ")
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def strip_title_prefix(title: str, summary: str) -> str:
    title = clean_text(title)
    summary = clean_text(summary)
    if not title or not summary:
        return summary
    for prefix in (f"【{title}】", title):
        if summary.startswith(prefix):
            return summary[len(prefix):].lstrip(" 。，,.：:】】\n")
    return summary


def normalize_for_hash(value: str) -> str:
    return re.sub(r"[\W_]+", "", value.lower())[:120]


def title_tokens(title: str) -> list[str]:
    text = str(title or "").lower()
    words = re.findall(r"[a-z0-9]+", text)
    chinese = re.findall(r"[\u4e00-\u9fff]", text)
    stop = {
        "a", "an", "the", "is", "are", "was", "were", "to", "of", "for", "and",
        "in", "on", "at", "with", "new", "says", "after", "from", "by", "as",
        "its", "about", "will", "may", "can", "could", "more", "than", "year",
        "today", "s", "t", "2026", "2025", "2027",
    }
    return [word for word in words if word not in stop] + chinese


def titles_are_similar(left: str, right: str) -> bool:
    a = normalize_for_hash(left)
    b = normalize_for_hash(right)
    if not a or not b:
        return False
    if a == b or (len(a) > 20 and SequenceMatcher(None, a, b).ratio() >= 0.94):
        return True
    ta = title_tokens(left)
    tb = title_tokens(right)
    if len(ta) < 4 or len(tb) < 4:
        return False
    overlap = set(ta) & set(tb)
    if len(overlap) < 4:
        return False
    # A shared leading entity plus at least four shared meaningful tokens is
    # almost always the same story republished by another outlet.
    return ta[:2] == tb[:2]


def item_id(title: str) -> str:
    return hashlib.sha1(normalize_for_hash(title).encode("utf-8")).hexdigest()[:24]


def normalize_link(value: str, base: str = "") -> str:
    raw = html.unescape(str(value or "").strip())
    if not raw:
        return ""
    if raw.startswith("//"):
        raw = "https:" + raw
    if base:
        raw = urljoin(base, raw)
    if not re.match(r"^https?://", raw, re.I):
        return ""
    parts = urlsplit(raw)
    query = "&".join(
        part for part in parts.query.split("&")
        if part and not part.lower().startswith(("utm_", "fbclid=", "gclid="))
    )
    return urlunsplit((parts.scheme, parts.netloc, parts.path, query, ""))


def ensure_https(value: str) -> str:
    raw = str(value or "").strip()
    if raw.startswith("//"):
        raw = "https:" + raw
    if raw.startswith("http://"):
        raw = "https://" + raw[len("http://"):]
    return raw if raw.startswith("https://") else ""


def first_image_from_html(value: str, base: str = "") -> str:
    if not value:
        return ""
    soup = BeautifulSoup(str(value), "html.parser")
    image = soup.find("img")
    if not image:
        return ""
    return ensure_https(normalize_link(image.get("src") or image.get("data-src") or "", base))


def entry_image(entry: Any, base: str = "") -> str:
    candidates: list[str] = []
    for key in ("media_content", "media_thumbnail"):
        for media in entry.get(key) or []:
            if isinstance(media, dict) and media.get("url"):
                candidates.append(str(media["url"]))
    for link in entry.get("links") or []:
        if isinstance(link, dict) and link.get("rel") == "enclosure" and link.get("href"):
            if not link.get("type") or str(link.get("type")).startswith("image"):
                candidates.append(str(link["href"]))
    for enclosure in entry.get("enclosures") or []:
        if isinstance(enclosure, dict) and enclosure.get("href"):
            candidates.append(str(enclosure["href"]))
    image = entry.get("image")
    if isinstance(image, dict) and image.get("href"):
        candidates.append(str(image["href"]))
    for candidate in candidates:
        url = ensure_https(normalize_link(candidate, base))
        if url:
            return url
    summary = entry.get("summary") or entry.get("description") or ""
    content = ""
    if isinstance(entry.get("content"), list) and entry["content"]:
        content = str(entry["content"][0].get("value") or "")
    return first_image_from_html(summary, base) or first_image_from_html(content, base)


def source_label(entry: Any, feed_name: str) -> str:
    source = entry.get("source")
    if isinstance(source, dict):
        title = clean_text(source.get("title"))
        if title and title.lower() not in ("google news", "google新闻", "google 新闻"):
            return title
    return feed_name


def is_mainly_chinese(text: str) -> bool:
    return len(re.findall(r"[\u4e00-\u9fff]", text or "")) >= 4


def classify(item: dict[str, Any]) -> str:
    title = str(item.get("title", ""))
    hint = item.get("hint")
    ai_title = any(contains_keyword(title, keyword) for keyword in AI_KEYWORDS)
    chain_title = any(contains_keyword(title, keyword) for keyword in BLOCKCHAIN_KEYWORDS)
    if hint in ("ai", "blockchain"):
        if ai_title and not chain_title:
            return "ai"
        if chain_title and not ai_title:
            return "blockchain"
        return hint
    text = f"{title} {item.get('summary', '')}"
    if any(contains_keyword(text, keyword) for keyword in AI_KEYWORDS):
        return "ai"
    if any(contains_keyword(text, keyword) for keyword in BLOCKCHAIN_KEYWORDS):
        return "blockchain"
    return "blockchain"


def contains_keyword(text: str, keyword: str) -> bool:
    lowered = (text or "").lower()
    word = keyword.lower()
    if re.fullmatch(r"[a-z0-9][a-z0-9 .+\-]*", word):
        return re.search(r"(?<![a-z0-9])" + re.escape(word) + r"(?![a-z0-9])", lowered) is not None
    return word in lowered


def has_topic(text: str) -> bool:
    return any(contains_keyword(text, keyword) for keyword in AI_KEYWORDS + BLOCKCHAIN_KEYWORDS)


def fetch_feed(feed: dict[str, Any], max_age_days: int) -> list[dict[str, Any]]:
    print(f"[feed] {feed['name']}", flush=True)
    try:
        response = requests.get(feed["url"], headers=HEADERS, timeout=20)
        response.raise_for_status()
        parsed = feedparser.parse(response.content)
    except Exception as error:  # noqa: BLE001
        print(f"  skipped: {error}", flush=True)
        return []
    now = beijing_now().astimezone(dt.timezone.utc)
    items: list[dict[str, Any]] = []
    for entry in parsed.entries[: feed.get("limit", 10)]:
        title = clean_text(entry.get("title"))
        raw_link = entry.get("link") or ""
        link = normalize_link(raw_link, feed["url"])
        if not title or not link:
            continue
        source = source_label(entry, feed["name"])
        if source and title.endswith(f" - {source}"):
            title = title[: -len(source) - 3].strip()
        raw_summary = entry.get("summary") or ""
        if isinstance(entry.get("content"), list) and entry["content"]:
            raw_summary = entry["content"][0].get("value") or raw_summary
        summary = clean_text(raw_summary)
        is_google = bool(feed.get("google"))
        if summary and normalize_for_hash(summary).startswith(normalize_for_hash(title)[:40]):
            # Google News often repeats the title and source as its description.
            if len(summary) <= len(title) + len(source) + 30:
                summary = ""
        if is_google and ("comprehensive up-to-date news coverage" in summary.lower()
                          or "aggregated from sources all over the world by google news" in summary.lower()):
            summary = ""
        summary = strip_title_prefix(title, summary)
        image = "" if is_google else entry_image(entry, feed["url"])
        if feed.get("require_keyword") and not has_topic(f"{title} {summary}"):
            continue
        published = entry.get("published_parsed") or entry.get("updated_parsed")
        if published:
            published_at = dt.datetime.fromtimestamp(calendar.timegm(published), tz=dt.timezone.utc)
        else:
            published_at = now
        if max_age_days > 0 and published_at < now - dt.timedelta(days=max_age_days):
            continue
        items.append({
            "id": item_id(title),
            "category": "",
            "hint": feed.get("category", ""),
            "title": title,
            "summary": summary[:700],
            "source": source,
            "link": link,
            "image": image,
            "publishedAt": iso_utc(published_at),
            "language": feed.get("language", ""),
        })
    print(f"  {len(items)} candidates", flush=True)
    return items


def telegram_title_and_summary(text: str) -> tuple[str, str]:
    raw = re.sub(r"\s+", " ", text or "").strip()
    if not raw:
        return "", ""
    title = ""
    summary = raw
    match = re.match(r"^【([^】]+)】(.*)$", raw)
    if match:
        title = match.group(1).strip()
        summary = match.group(2).strip() or raw
    else:
        embedded = re.match(r"^(.+?)\s*【[^】]+】(.*)$", raw)
        if embedded:
            title = clean_text(embedded.group(1))
            summary = raw
        else:
            title = re.split(r"[。！？\n]", raw, maxsplit=1)[0][:90]
            summary = raw
    if title in ("快讯", "公告", "新闻") or len(title) < 4:
        cleaned = re.sub(r"^【(?:快讯|公告|新闻)】\s*", "", raw)
        nested = re.match(r"^【([^】]+)】(.*)$", cleaned)
        if nested:
            title = nested.group(1).strip()
            summary = nested.group(2).strip() or cleaned
        else:
            title = re.split(r"【|金色财经报道|[。！？\n]", cleaned, maxsplit=1)[0][:90]
            summary = cleaned
    return clean_text(title), clean_text(summary)


def fetch_telegram(source: dict[str, Any], max_age_days: int) -> list[dict[str, Any]]:
    channel = source["channel"]
    print(f"[telegram] @{channel}", flush=True)
    try:
        response = requests.get(f"https://t.me/s/{channel}", headers=HEADERS, timeout=20)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
    except Exception as error:  # noqa: BLE001
        print(f"  skipped: {error}", flush=True)
        return []
    now = beijing_now().astimezone(dt.timezone.utc)
    items: list[dict[str, Any]] = []
    for wrap in soup.select(".tgme_widget_message_wrap")[-source.get("limit", 10):]:
        text_node = wrap.select_one(".tgme_widget_message_text")
        if not text_node:
            continue
        full_text = text_node.get_text(" ", strip=True)
        if len(full_text) < 20:
            continue
        title, summary = telegram_title_and_summary(full_text)
        if not title:
            continue
        summary = strip_title_prefix(title, summary)
        if source.get("require_keyword") and not has_topic(f"{title} {summary}"):
            continue
        link_node = wrap.select_one(".tgme_widget_message_date")
        link = normalize_link(link_node.get("href") if link_node else "")
        if not link:
            continue
        time_node = wrap.select_one("time[datetime]")
        published_at = now
        if time_node and time_node.get("datetime"):
            try:
                published_at = dt.datetime.fromisoformat(time_node["datetime"].replace("Z", "+00:00"))
            except ValueError:
                published_at = now
        if max_age_days > 0 and published_at < now - dt.timedelta(days=max_age_days):
            continue
        image = ""
        photo = wrap.select_one(".tgme_widget_message_photo_wrap")
        if photo:
            match = re.search(r'''url\(['"]?([^'")]+)['"]?\)''', photo.get("style") or "")
            if match:
                image = ensure_https(normalize_link(match.group(1)))
        items.append({
            "id": item_id(title),
            "category": "",
            "hint": source.get("category", ""),
            "title": title,
            "summary": summary[:700],
            "source": source["name"],
            "link": link,
            "image": image,
            "publishedAt": iso_utc(published_at),
            "language": source.get("language", "zh"),
        })
    print(f"  {len(items)} candidates", flush=True)
    return items


def github_headers(token: str) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "NEO-Wallet-News-Bot",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    return headers


def github_get(url: str, token: str) -> Any:
    response = requests.get(url, headers=github_headers(token), timeout=30)
    if response.status_code >= 400:
        raise RuntimeError(f"GitHub GET {url} returned {response.status_code}: {response.text[:300]}")
    return response.json()


def github_request(method: str, url: str, token: str, payload: Any = None) -> Any:
    response = requests.request(
        method,
        url,
        headers={**github_headers(token), "Content-Type": "application/json"},
        json=payload,
        timeout=40,
    )
    if response.status_code >= 400:
        raise RuntimeError(f"GitHub {method} {url} returned {response.status_code}: {response.text[:400]}")
    return response.json() if response.content else {}


def ensure_news_asset_branch(repo: str, token: str, branch: str) -> None:
    url = f"{GITHUB_API}/repos/{repo}/git/ref/heads/{branch}"
    response = requests.get(url, headers=github_headers(token), timeout=30)
    if response.status_code == 200:
        return
    if response.status_code != 404:
        raise RuntimeError(f"GitHub branch lookup returned {response.status_code}: {response.text[:200]}")
    main = github_get(f"{GITHUB_API}/repos/{repo}/git/ref/heads/main", token)
    github_request("POST", f"{GITHUB_API}/repos/{repo}/git/refs", token, {
        "ref": f"refs/heads/{branch}",
        "sha": main["object"]["sha"],
    })


def commit_news_assets(repo: str, token: str, branch: str, files: list[tuple[str, bytes]], message: str) -> None:
    if not files:
        return
    ensure_news_asset_branch(repo, token, branch)
    ref = github_get(f"{GITHUB_API}/repos/{repo}/git/ref/heads/{branch}", token)
    head_sha = ref["object"]["sha"]
    commit = github_get(f"{GITHUB_API}/repos/{repo}/git/commits/{head_sha}", token)
    base_tree = commit["tree"]["sha"]

    def upload_blob(entry: tuple[str, bytes]) -> tuple[str, str]:
        path, data = entry
        import base64
        result = github_request("POST", f"{GITHUB_API}/repos/{repo}/git/blobs", token, {
            "content": base64.b64encode(data).decode("ascii"),
            "encoding": "base64",
        })
        return path, result["sha"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        blobs = list(pool.map(upload_blob, files))
    tree = github_request("POST", f"{GITHUB_API}/repos/{repo}/git/trees", token, {
        "base_tree": base_tree,
        "tree": [
            {"path": path, "mode": "100644", "type": "blob", "sha": sha}
            for path, sha in blobs
        ],
    })
    new_commit = github_request("POST", f"{GITHUB_API}/repos/{repo}/git/commits", token, {
        "message": message,
        "tree": tree["sha"],
        "parents": [head_sha],
    })
    github_request("PATCH", f"{GITHUB_API}/repos/{repo}/git/refs/heads/{branch}", token, {
        "sha": new_commit["sha"],
        "force": False,
    })


def parse_release_body(body: str) -> list[dict[str, Any]]:
    match = re.search(
        r"<!--\s*" + MARKER_START + r"\s*([\s\S]*?)\s*" + MARKER_END + r"\s*-->",
        str(body or ""),
    )
    if not match:
        return []
    try:
        payload = json.loads(match.group(1))
    except json.JSONDecodeError:
        return []
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    if isinstance(payload, dict) and isinstance(payload.get("items"), list):
        return [item for item in payload["items"] if isinstance(item, dict)]
    return []


def fetch_history(repo: str, prefix: str, token: str) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for page in range(1, 51):
        url = f"{GITHUB_API}/repos/{repo}/releases?per_page=100&page={page}"
        releases = github_get(url, token)
        if not isinstance(releases, list):
            raise RuntimeError("GitHub releases returned invalid data")
        for release in releases:
            if (
                not release
                or release.get("draft")
                or release.get("prerelease")
                or not str(release.get("tag_name") or "").startswith(prefix)
            ):
                continue
            items.extend(parse_release_body(release.get("body") or ""))
        if len(releases) < 100:
            break
    print(f"[history] {len(items)} previously pushed items", flush=True)
    return items


def parse_ai_json(content: str) -> Any:
    text = str(content or "").strip()
    if text.startswith("```"):
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    start = text.find("{")
    if start >= 0:
        try:
            value, _ = json.JSONDecoder().raw_decode(text[start:])
            return value
        except json.JSONDecodeError:
            pass
    pairs = re.findall(
        r'\{\s*"id"\s*:\s*"([^"]+)"\s*,\s*"category"\s*:\s*"(ai|blockchain)"\s*\}',
        text,
    )
    if pairs:
        return {"items": [{"id": item_id, "category": category} for item_id, category in pairs]}
    raise ValueError("AI response did not contain a JSON object")


def call_ai_selector(candidates: list[dict[str, Any]], max_items: int) -> list[dict[str, str]]:
    if env("NEWS_AI_ENABLED", "1").lower() in ("0", "false", "no"):
        return []
    token = env("NEWS_AI_API_KEY") or env("GITHUB_TOKEN")
    model_candidates = []
    for item in candidates[:30]:
        model_candidates.append({
            "id": item["id"],
            "source": item.get("source", ""),
            "title": item.get("title", ""),
            "summary": item.get("summary", "")[:220],
            "publishedAt": item.get("publishedAt", ""),
        })
    system = (
        "You are a careful bilingual editor for NEO Wallet. Select up to "
        f"{max_items} fresh, substantive news items. Classify each as ai (AI "
        "computing, GPU, data centers, DePIN, AI infrastructure) or blockchain "
        "(crypto, Web3, public chains, on-chain markets). Keep original titles "
        "and summaries; do not rewrite or translate them. Reject duplicates, "
        "advertisements and low-signal listicles. Return only JSON: "
        '{"items":[{"id":"candidate-id","category":"ai"}]}.'
    )
    prompt = json.dumps(
        {
            "max_items": max_items,
            "candidates": model_candidates,
        },
        ensure_ascii=False,
    )
    keyless_candidates = [
        {
            "id": item["id"],
            "title": item.get("title", ""),
            "summary": item.get("summary", "")[:80],
        }
        for item in candidates[:10]
    ]
    keyless_prompt = json.dumps(
        {"max_items": max_items, "candidates": keyless_candidates},
        ensure_ascii=False,
    )
    providers: list[tuple[str, str, str, str]] = []
    custom_endpoint = env("NEWS_AI_ENDPOINT")
    if custom_endpoint:
        endpoint = custom_endpoint.rstrip("/")
        if not endpoint.endswith("/chat/completions"):
            endpoint += "/chat/completions"
        providers.append((
            "custom",
            endpoint,
            env("NEWS_AI_MODEL", DEFAULT_AI_MODEL),
            env("NEWS_AI_API_KEY") or token,
        ))
    gemini_key = env("GEMINI_API_KEY") or env("GOOGLE_API_KEY")
    if gemini_key:
        providers.append((
            "gemini",
            "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
            env("NEWS_GEMINI_MODEL", DEFAULT_AI_MODEL),
            gemini_key,
        ))
    pollinations_key = env("POLLINATIONS_API_KEY")
    if pollinations_key:
        providers.append((
            "pollinations",
            "https://gen.pollinations.ai/v1/chat/completions",
            env("NEWS_POLLINATIONS_MODEL", "openai/gpt-5.4-nano"),
            pollinations_key,
        ))
    for provider_name, endpoint, model, api_key in providers:
        try:
            headers = {
                "Content-Type": "application/json",
                "Accept": "application/json",
            }
            if api_key:
                headers["Authorization"] = f"Bearer {api_key}"
            response = requests.post(
                endpoint,
                headers=headers,
                json={
                    "model": model,
                    "temperature": 0.15,
                    "max_tokens": 900,
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": prompt},
                    ],
                },
                timeout=60,
            )
            if response.status_code >= 400:
                raise RuntimeError(f"returned {response.status_code}: {response.text[:200]}")
            data = response.json()
            content = data["choices"][0]["message"]["content"]
            if not isinstance(content, str):
                raise ValueError("missing message content")
            content = content.strip()
            parsed = parse_ai_json(content)
            picks = parsed.get("items") if isinstance(parsed, dict) else []
            if not isinstance(picks, list):
                raise ValueError("missing items array")
            result = []
            for pick in picks:
                if isinstance(pick, dict) and pick.get("id") and pick.get("category") in ("ai", "blockchain"):
                    result.append({"id": str(pick["id"]), "category": pick["category"]})
            if not result:
                raise ValueError("selected no valid items")
            print(f"[ai] selected {len(result)} items with {provider_name}/{model}", flush=True)
            return result[:max_items]
        except Exception as error:  # noqa: BLE001
            print(f"[ai] {provider_name}/{model} unavailable: {error}", flush=True)
    if env("NEWS_AI_KEYLESS_ENABLED", "1").lower() not in ("0", "false", "no"):
        try:
            import llmf
            reply = llmf.chat(
                keyless_prompt,
                system=system,
                model=env("NEWS_AI_KEYLESS_MODEL", "fast"),
                max_tokens=1200,
                temperature=0.15,
                json=True,
            )
            content = str(reply).strip()
            try:
                parsed = parse_ai_json(content)
            except Exception:
                print(f"[ai] keyless raw response: {content[:300]!r}", flush=True)
                raise
            picks = parsed.get("items") if isinstance(parsed, dict) else []
            if isinstance(picks, list):
                result = []
                for pick in picks:
                    if isinstance(pick, dict) and pick.get("id") and pick.get("category") in ("ai", "blockchain"):
                        result.append({"id": str(pick["id"]), "category": pick["category"]})
                if result:
                    provider_name = getattr(reply, "provider", "keyless")
                    model = getattr(reply, "model", "best")
                    print(f"[ai] selected {len(result)} items with keyless {provider_name}/{model}", flush=True)
                    return result[:max_items]
        except Exception as error:  # noqa: BLE001
            print(f"[ai] keyless provider unavailable: {error}", flush=True)
    print("[ai] all providers unavailable; using keyword fallback", flush=True)
    return []

def select_items(candidates: list[dict[str, Any]], max_items: int) -> list[dict[str, Any]]:
    ai_picks = call_ai_selector(candidates, max_items)
    scoring = {candidate["id"]: candidate for candidate in candidates}
    target_ai = max(1, max_items // 2)
    target_chain = max(1, max_items - target_ai) if max_items > 1 else 0
    selected: list[dict[str, Any]] = []
    used: set[str] = set()
    counts = {"ai": 0, "blockchain": 0}
    targets = {"ai": target_ai, "blockchain": target_chain}

    def add(candidate: dict[str, Any], category: str) -> None:
        if candidate["id"] in used or len(selected) >= max_items:
            return
        candidate["category"] = category
        selected.append(candidate)
        used.add(candidate["id"])
        counts[category] += 1

    for pick in ai_picks:
        candidate = scoring.get(pick["id"])
        category = pick.get("category")
        if not candidate or category not in ("ai", "blockchain"):
            continue
        if counts[category] >= targets[category]:
            continue
        add(candidate, category)

    # When the AI actually produced a curated set, keep it.  Filling every
    # remaining slot with keyword candidates tends to add a second language
    # version of the same story (for example an English and a Chinese NRG
    # article).  The language-balance pass below still guarantees Chinese
    # coverage in each section.
    if selected:
        for item in selected:
            item["category"] = classify(item)
        selected.sort(key=lambda item: item.get("publishedAt", ""), reverse=True)
        return selected

    fallback = []
    for candidate in candidates:
        if candidate["id"] in used:
            continue
        candidate["category"] = classify(candidate)
        fallback.append(candidate)

    for category in ("ai", "blockchain"):
        for candidate in fallback:
            if counts[category] >= targets[category] or len(selected) >= max_items:
                break
            if candidate["id"] in used or candidate["category"] != category:
                continue
            add(candidate, category)

    for candidate in fallback:
        if len(selected) >= max_items:
            break
        if candidate["id"] in used:
            continue
        add(candidate, candidate["category"])

    selected.sort(key=lambda item: item.get("publishedAt", ""), reverse=True)
    return selected

def ensure_language_balance(selected: list[dict[str, Any]], candidates: list[dict[str, Any]], max_items: int) -> list[dict[str, Any]]:
    """Keep at least one Chinese-language item in each section when available."""
    for category in ("ai", "blockchain"):
        if any(item.get("category") == category and item.get("language") == "zh" for item in selected):
            continue
        used = {item["id"] for item in selected}
        pool = []
        for candidate in candidates:
            if candidate["id"] in used or candidate.get("language") != "zh":
                continue
            candidate["category"] = candidate.get("category") or classify(candidate)
            if candidate["category"] == category:
                pool.append(candidate)
        if not pool:
            continue
        pool.sort(
            key=lambda item: (
                bool(item.get("image")) + bool(item.get("summary")),
                item.get("publishedAt", ""),
            ),
            reverse=True,
        )
        if len(selected) < max_items:
            selected.append(pool[0])
            continue
        same_category = [
            item for item in selected
            if item.get("category") == category and item.get("language") != "zh"
        ]
        if not same_category:
            continue
        replacement = min(same_category, key=lambda item: item.get("publishedAt", ""))
        index = selected.index(replacement)
        selected[index] = pool[0]
    selected.sort(key=lambda item: item.get("publishedAt", ""), reverse=True)
    return selected


def fetch_page_meta(url: str) -> dict[str, str]:
    if "news.google.com" in url or "t.me/" in url:
        return {"image": "", "description": ""}
    try:
        response = requests.get(url, headers=HEADERS, timeout=10, allow_redirects=True)
        response.raise_for_status()
        soup = BeautifulSoup(response.text, "html.parser")
        image = ""
        for selector, attribute in (
            ('meta[property="og:image"]', "content"),
            ('meta[name="twitter:image"]', "content"),
            ('link[rel="image_src"]', "href"),
        ):
            node = soup.select_one(selector)
            if node and node.get(attribute):
                image = ensure_https(normalize_link(node.get(attribute), response.url))
                if image:
                    break
        description = ""
        for selector, attribute in (
            ('meta[name="description"]', "content"),
            ('meta[property="og:description"]', "content"),
        ):
            node = soup.select_one(selector)
            if node and node.get(attribute):
                description = clean_text(node.get(attribute))
                if description:
                    break
        return {"image": image, "description": description}
    except Exception:
        return {"image": "", "description": ""}


def resolve_publisher_url(url: str) -> str:
    if "news.google.com" not in str(url or ""):
        return url
    try:
        decoded = decode_google_news(url)
        if isinstance(decoded, str) and decoded.startswith(("http://", "https://")):
            return decoded
    except Exception:
        pass
    return url


def fetch_article_page(url: str) -> tuple[str, str]:
    response = requests.get(url, headers=HEADERS, timeout=18, allow_redirects=True)
    response.raise_for_status()
    if not response.encoding or response.encoding.lower() == "iso-8859-1":
        response.encoding = response.apparent_encoding
    return response.text, response.url


def extract_article_page(html_text: str, url: str) -> tuple[str, list[str]]:
    soup = BeautifulSoup(html_text, "html.parser")
    for bad in soup.select(
        "script, style, noscript, nav, header, footer, aside, form, iframe, svg, canvas, template, "
        "[aria-hidden='true'], .advertisement, .ads, .ad, [class*='advert'], [id*='advert'], "
        "[class*='cookie'], [class*='newsletter'], [class*='social'], [class*='share']"
    ):
        bad.decompose()

    meta_images: list[str] = []
    for selector, attribute in (
        ('meta[property="og:image"]', "content"),
        ('meta[name="twitter:image"]', "content"),
        ('link[rel="image_src"]', "href"),
    ):
        for node in soup.select(selector):
            value = node.get(attribute)
            image = ensure_https(normalize_link(value, url)) if value else ""
            if image and image not in meta_images:
                meta_images.append(image)

    candidates = soup.select("article, main, [role='main']")
    if not candidates:
        candidates = soup.select("div")
    best = None
    best_score = 0
    for candidate in candidates:
        score = sum(len(clean_text(p.get_text(" ", strip=True))) for p in candidate.find_all("p", recursive=True))
        if candidate.name == "article" and score > 0:
            score += 200
        if score > best_score:
            best = candidate
            best_score = score
    if best is None or best_score < 200:
        best = soup.body or soup

    blocks: list[str] = []
    seen: set[str] = set()
    total = 0
    for node in best.find_all(["p", "h2", "h3", "h4", "blockquote", "li"], recursive=True):
        if node.find_parent(["nav", "footer", "header", "aside"]):
            continue
        text = clean_text(node.get_text(" ", strip=True))
        if len(text) < 20 or text in seen:
            continue
        seen.add(text)
        blocks.append(text)
        total += len(text)
        if total >= 20000:
            break
    content = "\n\n".join(blocks)
    if len(content) < 200:
        paragraphs = []
        for node in soup.find_all("p", recursive=True):
            text = clean_text(node.get_text(" ", strip=True))
            if len(text) >= 40 and text not in paragraphs:
                paragraphs.append(text)
            if sum(len(p) for p in paragraphs) >= 20000:
                break
        content = "\n\n".join(paragraphs)
        if content and (best is None or best_score < 200):
            best = soup.body or soup

    images: list[str] = list(meta_images)
    if best is not None:
        for node in best.find_all("img", recursive=True):
            value = node.get("src") or node.get("data-src") or node.get("data-original") or node.get("data-lazy-src")
            if not value and node.get("srcset"):
                value = str(node.get("srcset")).split(",")[0].strip().split(" ")[0]
            image = ensure_https(normalize_link(value, url)) if value else ""
            if not image or image in images:
                continue
            lower = image.lower()
            if any(part in lower for part in ("logo", "icon", "avatar", "author", "sprite", "/ad/", "ads.")):
                continue
            if lower.endswith(".svg"):
                continue
            images.append(image)
    # Prefer feed/og images and cap the work.
    return content.strip(), images[:6]


def download_article_image(url: str) -> bytes:
    try:
        response = requests.get(url, headers=HEADERS, timeout=15, stream=True, allow_redirects=True)
        response.raise_for_status()
        content_type = (response.headers.get("content-type") or "").lower()
        if content_type and not content_type.startswith("image/"):
            raise ValueError("not an image")
        chunks = []
        total = 0
        for chunk in response.iter_content(65536):
            if not chunk:
                continue
            total += len(chunk)
            if total > 8_000_000:
                raise ValueError("image too large")
            chunks.append(chunk)
        raw = b"".join(chunks)
        image = Image.open(BytesIO(raw))
        image = ImageOps.exif_transpose(image)
        if image.width < 280 or image.height < 160:
            raise ValueError("image too small")
        image = image.convert("RGB")
        image.thumbnail((1200, 1200), Image.Resampling.LANCZOS)
        output = BytesIO()
        image.save(output, format="JPEG", quality=80, optimize=True)
        return output.getvalue()
    except Exception:
        return b""


def prepare_articles(items: list[dict[str, Any]]) -> None:
    def work(item: dict[str, Any]) -> None:
        link = resolve_publisher_url(item.get("link", ""))
        item["link"] = link
        content = str(item.get("summary") or "")
        image_urls: list[str] = []
        if item.get("image"):
            image_urls.append(str(item["image"]))
        if "t.me/" not in link:
            try:
                html_text, final_url = fetch_article_page(link)
                item["link"] = final_url
                extracted, images = extract_article_page(html_text, final_url)
                if extracted:
                    content = extracted
                image_urls.extend(images)
            except Exception:
                pass
        content = strip_title_prefix(item.get("title", ""), content)
        if len(content) > 20000:
            content = content[:20000]
        item["content"] = content or str(item.get("summary") or "")
        deduped_urls: list[str] = []
        for image_url in image_urls:
            image_url = ensure_https(image_url)
            if image_url and image_url not in deduped_urls:
                deduped_urls.append(image_url)
        image_bytes: list[bytes] = []
        for image_url in deduped_urls:
            if len(image_bytes) >= 2:
                break
            image_data = download_article_image(image_url)
            if image_data:
                image_bytes.append(image_data)
        item["_image_bytes"] = image_bytes
        item["imageCount"] = len(image_bytes)
        print(f"[article] {item.get('title', '')[:70]} · text={len(item['content'])} images={len(image_bytes)}", flush=True)

    with ThreadPoolExecutor(max_workers=4) as pool:
        list(pool.map(work, items))


def publish_news_assets(repo: str, token: str, items: list[dict[str, Any]], generated_at: dt.datetime) -> None:
    if not token:
        raise RuntimeError("GITHUB_TOKEN is required to publish news article assets")
    branch = env("NEWS_ASSET_BRANCH", "news-assets")
    stamp = generated_at.strftime("%Y%m%d-%H%M%S")
    files: list[tuple[str, bytes]] = []
    for item in items:
        image_urls: list[str] = []
        for index, image_data in enumerate(item.get("_image_bytes") or []):
            path = f"news/{stamp}/{item['id']}/image-{index + 1}.jpg"
            files.append((path, image_data))
            image_urls.append(f"https://raw.githubusercontent.com/{repo}/{branch}/{path}")
        article = {
            "id": item.get("id", ""),
            "title": item.get("title", ""),
            "summary": item.get("summary", ""),
            "source": item.get("source", ""),
            "link": item.get("link", ""),
            "publishedAt": item.get("publishedAt", ""),
            "language": item.get("language", ""),
            "content": item.get("content", ""),
            "images": image_urls,
        }
        article_path = f"news/{stamp}/{item['id']}/article.json"
        files.append((article_path, json.dumps(article, ensure_ascii=False, indent=2).encode("utf-8")))
        item["images"] = image_urls
        item["image"] = image_urls[0] if image_urls else item.get("image", "")
        item["contentUrl"] = f"https://raw.githubusercontent.com/{repo}/{branch}/{article_path}"
        item.pop("_image_bytes", None)
    commit_news_assets(repo, token, branch, files, f"news: add article assets for {stamp}")



def make_release_body(items: list[dict[str, Any]], generated_at: dt.datetime) -> str:
    items = [
        {
            key: value
            for key, value in item.items()
            if key not in ("hint", "content", "imageCount") and not key.startswith("_")
        }
        for item in items
    ]
    lines = [f"## NEO 新闻 · {generated_at.strftime('%Y-%m-%d %H:%M')} (UTC+8)", ""]
    for category, heading in (("ai", "AI 算力"), ("blockchain", "区块链")):
        section = [item for item in items if item.get("category") == category]
        if not section:
            continue
        lines.extend([f"### {heading}", ""])
        for item in section:
            title = str(item.get("title") or "").replace("[", "\\[").replace("]", "\\]")
            lines.append(f"- **[{title}]({item.get('link', '')})**")
            meta = " · ".join(part for part in [item.get("source", ""), item.get("publishedAt", "")] if part)
            if meta:
                lines.append(f"  {meta}")
            if item.get("summary"):
                lines.append(f"  {item['summary']}")
        lines.append("")
    payload = {
        "generatedAt": iso_utc(generated_at),
        "items": items,
    }
    lines.extend([
        "<!--",
        MARKER_START,
        json.dumps(payload, ensure_ascii=False, indent=2),
        MARKER_END,
        "-->",
    ])
    return "\n".join(lines).strip() + "\n"


def create_release(repo: str, token: str, items: list[dict[str, Any]], generated_at: dt.datetime) -> str:
    if not token:
        raise RuntimeError("GITHUB_TOKEN is required to publish a news release")
    tag_prefix = env("NEWS_TAG_PREFIX", DEFAULT_TAG_PREFIX)
    tag = f"{tag_prefix}{generated_at.strftime('%Y%m%d-%H%M%S')}"
    title = f"NEO 新闻 · {generated_at.strftime('%Y-%m-%d %H:%M')}"
    body = make_release_body(items, generated_at)
    payload = {
        "tag_name": tag,
        "target_commitish": env("GITHUB_REF_NAME", "main"),
        "name": title,
        "body": body,
        "draft": False,
        "prerelease": False,
        "make_latest": "false",
    }
    response = requests.post(
        f"{GITHUB_API}/repos/{repo}/releases",
        headers={**github_headers(token), "Content-Type": "application/json"},
        json=payload,
        timeout=30,
    )
    if response.status_code >= 400:
        raise RuntimeError(f"GitHub release create returned {response.status_code}: {response.text[:400]}")
    data = response.json()
    return str(data.get("html_url") or tag)


def main() -> int:
    parser = argparse.ArgumentParser(description="Collect and publish NEO news releases")
    parser.add_argument("--dry-run", action="store_true", help="Print the selected items without publishing")
    parser.add_argument("--max-items", type=int, default=int(env("NEWS_MAX_ITEMS", "10")))
    parser.add_argument("--max-age-days", type=int, default=int(env("NEWS_MAX_AGE_DAYS", "14")))
    args = parser.parse_args()

    repo = env("NEWS_REPO") or env("GITHUB_REPOSITORY") or DEFAULT_REPO
    token = env("GITHUB_TOKEN")
    if repo == DEFAULT_REPO and env("GITHUB_REPOSITORY") and env("GITHUB_REPOSITORY") != DEFAULT_REPO:
        # The workflow runs inside the target repository; use it unless explicitly overridden.
        repo = env("GITHUB_REPOSITORY")

    tag_prefix = env("NEWS_TAG_PREFIX", DEFAULT_TAG_PREFIX)
    history = fetch_history(repo, tag_prefix, token)
    seen_ids = {str(item.get("id") or "") for item in history}
    seen_links = {str(item.get("link") or "") for item in history if item.get("link")}
    candidates: list[dict[str, Any]] = []
    batch_ids: set[str] = set()
    batch_links: set[str] = set()
    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(lambda feed: fetch_feed(feed, args.max_age_days), FEEDS))
        results.extend(
            list(pool.map(lambda source: fetch_telegram(source, args.max_age_days), TELEGRAM_SOURCES))
        )
    for group in results:
        for item in group:
            if item["id"] in seen_ids or item["id"] in batch_ids:
                continue
            if item["link"] in seen_links or item["link"] in batch_links:
                continue
            batch_ids.add(item["id"])
            batch_links.add(item["link"])
            candidates.append(item)
    history_titles = [str(item.get("title") or "") for item in history if item.get("title")]
    deduped: list[dict[str, Any]] = []
    seen_titles = list(history_titles)
    for candidate in candidates:
        title = candidate.get("title", "")
        if any(titles_are_similar(title, old) for old in seen_titles):
            continue
        seen_titles.append(title)
        deduped.append(candidate)
    candidates = deduped
    candidates.sort(key=lambda item: item.get("publishedAt", ""), reverse=True)
    print(f"[candidates] {len(candidates)} new items after dedupe", flush=True)
    if not candidates:
        print("No new news items; skipping release.", flush=True)
        return 0
    selected = select_items(candidates, max(1, args.max_items))
    selected = ensure_language_balance(selected, candidates, max(1, args.max_items))
    prepare_articles(selected)
    generated_at = beijing_now()
    if args.dry_run:
        preview = [
            {key: value for key, value in item.items() if not key.startswith("_")}
            for item in selected
        ]
        print(json.dumps({"generatedAt": iso_utc(generated_at), "items": preview}, ensure_ascii=False, indent=2))
        return 0
    publish_news_assets(repo, token, selected, generated_at)
    url = create_release(repo, token, selected, generated_at)
    print(f"Published {len(selected)} items: {url}", flush=True)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as exc:  # noqa: BLE001
        print(f"ERROR: {exc}", file=sys.stderr, flush=True)
        raise
