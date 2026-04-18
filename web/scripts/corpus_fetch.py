#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
仅抓取并输出 corpus-articles.generated.json（不入库）。
若需抓取并写入数据库，请用 corpus_seed.py。

依赖：python -m pip install -r scripts/requirements-corpus.txt

用法：
  python scripts/corpus_fetch.py
  python scripts/corpus_fetch.py --skip-shanyue
  python scripts/corpus_fetch.py --skip-vue --delay-ms 400
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from corpus_lib import articles_to_json_payload, collect_articles


def main() -> None:
    ap = argparse.ArgumentParser(description="抓取全文库 JSON")
    ap.add_argument("--skip-vue", action="store_true", help="不抓 vue3js 面试站")
    ap.add_argument("--skip-shanyue", action="store_true", help="不抓山月 deploy 页")
    ap.add_argument("--delay-ms", type=int, default=280, help="vue3js 逐页间隔（毫秒）")
    args = ap.parse_args()

    articles = collect_articles(
        skip_vue=args.skip_vue,
        skip_shanyue=args.skip_shanyue,
        delay_ms=args.delay_ms,
    )
    out_path = _SCRIPT_DIR / "corpus-articles.generated.json"
    out_path.write_text(articles_to_json_payload(articles, generated_by="corpus_fetch.py"), encoding="utf-8")
    print(f"已写入 {len(articles)} 篇 -> {out_path}")


if __name__ == "__main__":
    main()
