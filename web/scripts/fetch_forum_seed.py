#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
从 Dev.to 公开 API 拉取开发类文章摘要，生成 forum-seed.generated.json。

仅保存标题、摘要与原文链接，不抓取全文，便于站内演示并降低版权风险。
依赖：Python 3.9+ 标准库（urllib），无需 pip 安装。

面试 / 部署全文请使用 python scripts/corpus_seed.py（爬取并写入库）；仅需 JSON 时用 corpus_fetch.py。
"""

from __future__ import annotations

import json
import urllib.request
from pathlib import Path

TAG_TO_SLUG: dict[str, str] = {
    "javascript": "frontend",
    "react": "frontend",
    "vue": "frontend",
    "css": "frontend",
    "webdev": "frontend",
    "beginners": "frontend",
    "typescript": "frontend",
    "python": "engineering",
    "go": "engineering",
    "node": "engineering",
    "backend": "engineering",
    "ruby": "engineering",
    "docker": "engineering",
    "devops": "engineering",
    "kubernetes": "engineering",
    "discuss": "frontend",
    "business": "frontend",
    "finance": "frontend",
    "startup": "strategy",
    "productivity": "tools",
    "tooling": "tools",
    "opensource": "tools",
    "ai": "ai",
    "machinelearning": "ai",
    "datascience": "quant",
    "algorithms": "quant",
}

QUERIES: list[tuple[str, str]] = [
    ("webdev", "frontend"),
    ("javascript", "frontend"),
    ("python", "engineering"),
    ("datascience", "quant"),
    ("startup", "strategy"),
    ("productivity", "tools"),
    ("machinelearning", "ai"),
]


def map_category_slug(tags: list[str], fallback: str) -> str:
    """根据文章标签映射到本站板块 slug。"""
    for raw in tags or []:
        key = raw.lower() if isinstance(raw, str) else ""
        if key in TAG_TO_SLUG:
            return TAG_TO_SLUG[key]
    return fallback


def fetch_articles_by_tag(tag: str, per_page: int = 9) -> list[dict]:
    """请求 Dev.to 文章列表。"""
    url = f"https://dev.to/api/articles?tag={tag}&per_page={per_page}&state=all"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "AlphaLabs-ForumSeed/1.0 (+https://dev.to)"},
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    seen: set[str] = set()
    items: list[dict] = []

    for tag, fallback_slug in QUERIES:
        try:
            rows = fetch_articles_by_tag(tag)
        except Exception as exc:
            print(f"[warn] 跳过标签 {tag}: {exc}")
            continue

        for row in rows:
            link = (row.get("url") or "").strip()
            if not link or link in seen:
                continue
            seen.add(link)

            title = (row.get("title") or "").strip() or "Untitled"
            desc = (row.get("description") or "").strip()
            tag_list = row.get("tag_list") or []

            items.append(
                {
                    "title": title[:200],
                    "excerpt": desc[:900],
                    "sourceUrl": link,
                    "sourceName": "DEV Community",
                    "categorySlug": map_category_slug(tag_list, fallback_slug),
                }
            )

    out_path = Path(__file__).resolve().parent / "forum-seed.generated.json"
    out_path.write_text(
        json.dumps({"items": items}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    print(f"已写入 {len(items)} 条摘要（Dev.to）-> {out_path}")


if __name__ == "__main__":
    main()
