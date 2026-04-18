#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""外链全文抓取（Markdown），供 corpus_fetch / corpus_seed 共用。"""

from __future__ import annotations

import json
import re
import time
import urllib.error
import urllib.request
from typing import Any, Callable
from urllib.parse import quote

try:
    import html2text
    from bs4 import BeautifulSoup
except ImportError as e:
    raise SystemExit(
        "缺少依赖，请执行: python -m pip install -r scripts/requirements-corpus.txt\n" f"详情: {e}"
    ) from e

VUE3_INTERVIEW_INDEX = "https://vue3js.cn/interview/"
SHANYUE_DEPLOY_ENTRY = "https://q.shanyue.tech/deploy"

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 AlphaLabs-Corpus/1.0"
)


def fetch_html(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=50) as resp:
        return resp.read().decode("utf-8", errors="replace")


def doc_title_from_html(html: str) -> str:
    m = re.search(r"<title[^>]*>([\s\S]*?)</title>", html, re.I)
    if not m:
        return ""
    t = re.sub(r"<[^>]+>", " ", m.group(1))
    t = re.sub(r"\s+", " ", t).strip()
    t = re.sub(r"\s+[–—-]\s*.+$", "", t)
    return t.strip()


def path_to_slug(path: str) -> str:
    path = path.split("#")[0]
    path = re.sub(r"^/interview/", "", path)
    path = path.replace("/", "-")
    path = re.sub(r"\.html?$", "", path, flags=re.I)
    return path


def html_fragment_to_md(html_fragment: str) -> str:
    h = html2text.HTML2Text()
    h.ignore_links = False
    h.body_width = 0
    h.unicode_snob = True
    return h.handle(html_fragment).strip()


def discover_vue_paths(index_html: str) -> list[str]:
    return sorted(set(re.findall(r'href="(/interview/[^"#]+\.html)"', index_html)))


def interview_href_to_absolute_url(base: str, path: str) -> str:
    """将站点 href 转为可请求的绝对 URL（对路径分段做 percent-encode，避免空格、= 等非法字符）。"""
    raw = path.split("#")[0]
    if not raw.startswith("/"):
        raw = "/" + raw
    segments = [seg for seg in raw.split("/") if seg]
    encoded = "/" + "/".join(quote(seg, safe="") for seg in segments)
    return f"{base}{encoded}"


def _lookup_existing_row(
    existing_by_url: dict[str, dict[str, Any]], base: str, path: str
) -> dict[str, Any] | None:
    """兼容断点里存的未编码 sourceUrl 与当前规范编码 URL。"""
    canonical = interview_href_to_absolute_url(base, path)
    legacy = base + path.split("#")[0]
    for key in (canonical, legacy):
        if key in existing_by_url:
            return dict(existing_by_url[key])
    return None


def fetch_vue_articles(
    delay_ms: int,
    *,
    existing_by_url: dict[str, dict[str, Any]] | None = None,
    on_after_page: Callable[[list[dict[str, Any]]], None] | None = None,
    on_progress: Callable[[int, int, str, bool], None] | None = None,
) -> list[dict[str, Any]]:
    """
    按目录页顺序抓取 vue3js 面试题。

    :param existing_by_url: 已抓过的 sourceUrl -> 行；命中则跳过网络请求（断点续跑）。
    :param on_after_page: 每处理完一个 path 后回调当前完整 out 列表（用于写 checkpoint）。
    :param on_progress: (当前序号1-based, 总数, url, 是否来自缓存)。
    """
    base = "https://vue3js.cn"
    existing_by_url = existing_by_url or {}
    try:
        index_html = fetch_html(VUE3_INTERVIEW_INDEX)
    except urllib.error.HTTPError as e:
        print(f"[warn] vue3js 首页失败: {e}")
        return []
    paths = discover_vue_paths(index_html)
    total = len(paths)
    print(f"[vue3js] 自首页解析到 {total} 个页面")
    out: list[dict[str, Any]] = []
    for order, path in enumerate(paths):
        url = interview_href_to_absolute_url(base, path)
        cached = _lookup_existing_row(existing_by_url, base, path)
        if cached is not None:
            cached["sortOrder"] = order
            cached["sourceUrl"] = url
            out.append(cached)
            if on_progress:
                on_progress(order + 1, total, url, True)
            if on_after_page:
                on_after_page(out)
            continue

        time.sleep(delay_ms / 1000.0)
        try:
            html = fetch_html(url)
        except Exception as exc:
            print(f"[warn] 跳过 {url}: {exc}")
            if on_progress:
                on_progress(order + 1, total, url, False)
            if on_after_page:
                on_after_page(out)
            continue
        soup = BeautifulSoup(html, "html.parser")
        box = soup.select_one(".theme-default-content") or soup.select_one("main .content__default")
        if not box:
            print(f"[warn] 跳过（无 .theme-default-content）: {url}")
            if on_progress:
                on_progress(order + 1, total, url, False)
            if on_after_page:
                on_after_page(out)
            continue
        h1 = box.find("h1")
        title = (h1.get_text(strip=True) if h1 else "") or doc_title_from_html(html) or path_to_slug(path)
        body_md = html_fragment_to_md(str(box))
        if not body_md:
            print(f"[warn] 跳过（空 Markdown）: {url}")
            if on_progress:
                on_progress(order + 1, total, url, False)
            if on_after_page:
                on_after_page(out)
            continue
        out.append(
            {
                "corpusKey": "vue3js-interview",
                "slug": path_to_slug(path),
                "title": title[:500],
                "bodyMd": body_md,
                "sourceUrl": url,
                "sortOrder": order,
            }
        )
        if on_progress:
            on_progress(order + 1, total, url, False)
        if on_after_page:
            on_after_page(out)
        if (order + 1) % 40 == 0 or order + 1 == total:
            print(f"[vue3js] 进度 {order + 1}/{total}，已成功条目 {len(out)}")
    print(f"[vue3js] 本轮列表共 {len(out)} 条（含缓存复用）")
    return out


def fetch_shanyue_deploy() -> dict[str, Any] | None:
    url = SHANYUE_DEPLOY_ENTRY
    try:
        html = fetch_html(url)
    except Exception as exc:
        print(f"[warn] shanyue deploy 失败: {exc}")
        return None
    soup = BeautifulSoup(html, "html.parser")
    box = soup.find("article") or soup.find("main")
    if not box:
        print("[warn] shanyue deploy: 未找到 article/main")
        return None
    for el in box.find_all(["nav", "footer", "script", "style"]):
        el.decompose()
    title = doc_title_from_html(html) or "前端部署"
    body_md = html_fragment_to_md(str(box))
    if not body_md:
        return None
    return {
        "corpusKey": "shanyue-deploy",
        "slug": "index",
        "title": title[:500],
        "bodyMd": body_md,
        "sourceUrl": url,
        "sortOrder": 0,
    }


def collect_articles(*, skip_vue: bool, skip_shanyue: bool, delay_ms: int) -> list[dict[str, Any]]:
    """抓取全部语料行（与 Prisma CorpusArticle 字段对齐的 dict 列表）。"""
    articles: list[dict[str, Any]] = []
    if not skip_vue:
        articles.extend(fetch_vue_articles(delay_ms))
    if not skip_shanyue:
        row = fetch_shanyue_deploy()
        if row:
            articles.append(row)
    return articles


def articles_to_json_payload(articles: list[dict[str, Any]], *, generated_by: str) -> str:
    return json.dumps(
        {"version": 1, "generatedBy": generated_by, "articles": articles},
        ensure_ascii=False,
        indent=2,
    )
