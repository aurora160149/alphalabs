#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
抓取外链全文并直接写入 PostgreSQL（CorpusArticle），与 Next/Prisma 共用 DATABASE_URL。

会读取项目根目录 .env（若存在且环境变量未设置则写入 os.environ）。

断点续跑：默认读取 scripts/corpus-articles.checkpoint.json，已抓过的 URL 不会重复请求；
每处理完一个目录项会原子写入 checkpoint。跑完后默认删除 checkpoint，可用 --keep-checkpoint 保留。

依赖：python -m pip install -r scripts/requirements-corpus.txt

用法：
  python scripts/corpus_seed.py
  python scripts/corpus_seed.py --no-resume
  python scripts/corpus_seed.py --write-json --keep-checkpoint
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import uuid
from pathlib import Path

_SCRIPT_DIR = Path(__file__).resolve().parent
if str(_SCRIPT_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPT_DIR))

from corpus_lib import articles_to_json_payload, fetch_shanyue_deploy, fetch_vue_articles

try:
    import psycopg2
except ImportError as e:
    raise SystemExit(
        "缺少 psycopg2，请执行: python -m pip install -r scripts/requirements-corpus.txt\n" f"详情: {e}"
    ) from e

CHECKPOINT_NAME = "corpus-articles.checkpoint.json"


def load_env_file() -> None:
    """从 web/.env 加载键值（不覆盖已存在的环境变量）。"""
    env_path = _SCRIPT_DIR.parent / ".env"
    if not env_path.is_file():
        return
    for raw in env_path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, val = line.partition("=")
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


def checkpoint_path() -> Path:
    return _SCRIPT_DIR / CHECKPOINT_NAME


def load_checkpoint() -> list[dict]:
    """读取断点文件；不存在或损坏则返回空列表。"""
    path = checkpoint_path()
    if not path.is_file():
        return []
    try:
        raw = json.loads(path.read_text(encoding="utf-8"))
        rows = raw.get("articles")
        return rows if isinstance(rows, list) else []
    except (json.JSONDecodeError, OSError):
        print("[warn] checkpoint 损坏或无法读取，将从头抓 vue")
        return []


def save_checkpoint(articles: list[dict]) -> None:
    """原子写入断点（无缩进，减小体积）。"""
    path = checkpoint_path()
    tmp = path.with_suffix(".json.tmp")
    payload = {"version": 1, "articles": articles}
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)


def upsert_corpus_articles(articles: list[dict]) -> int:
    """按 sourceUrl upsert，行为对齐 Prisma import-corpus-from-json。"""
    dsn = (os.environ.get("DATABASE_URL") or "").strip()
    if not dsn:
        raise SystemExit("未设置 DATABASE_URL（请在 .env 中配置或导出环境变量）")

    # 按 (corpusKey, slug) 合并，便于 sourceUrl 从「未编码」升级为「编码」后仍更新同一条
    upsert_sql = """
    INSERT INTO "CorpusArticle" (
      "id", "corpusKey", "slug", "title", "bodyMd", "sourceUrl", "sortOrder", "createdAt", "updatedAt"
    ) VALUES (%s, %s, %s, %s, %s, %s, %s, NOW(), NOW())
    ON CONFLICT ("corpusKey", "slug") DO UPDATE SET
      "title" = EXCLUDED."title",
      "bodyMd" = EXCLUDED."bodyMd",
      "sourceUrl" = EXCLUDED."sourceUrl",
      "sortOrder" = EXCLUDED."sortOrder",
      "updatedAt" = NOW()
    """

    n = 0
    conn = psycopg2.connect(dsn)
    try:
        with conn.cursor() as cur:
            for i, row in enumerate(articles):
                corpus_key = (row.get("corpusKey") or "").strip()
                slug = (row.get("slug") or "").strip()
                title = (row.get("title") or "").strip()
                body_md = (row.get("bodyMd") or "").strip()
                source_url = (row.get("sourceUrl") or "").strip()
                sort_order = row.get("sortOrder") if isinstance(row.get("sortOrder"), int) else i

                if not corpus_key or not slug or not title or not body_md or not source_url:
                    continue

                new_id = str(uuid.uuid4())
                cur.execute(
                    upsert_sql,
                    (
                        new_id,
                        corpus_key,
                        slug,
                        title[:500],
                        body_md,
                        source_url,
                        sort_order,
                    ),
                )
                n += 1
        conn.commit()
    finally:
        conn.close()
    return n


def sync_corpus_forum_category_ids() -> None:
    """将 CorpusArticle 按 column-categories.json 的 corpusKey↔slug 写入 forumCategoryId（需已迁移该列）。"""
    col_path = _SCRIPT_DIR.parent / "src" / "lib" / "content" / "column-categories.json"
    if not col_path.is_file():
        print("[warn] 未找到 column-categories.json，跳过 forumCategoryId 同步")
        return
    cols = json.loads(col_path.read_text(encoding="utf-8"))
    if not isinstance(cols, list):
        return
    dsn = (os.environ.get("DATABASE_URL") or "").strip()
    if not dsn:
        return
    conn = psycopg2.connect(dsn)
    try:
        with conn.cursor() as cur:
            for col in cols:
                if not isinstance(col, dict):
                    continue
                ck = (col.get("corpusKey") or "").strip()
                slug = (col.get("slug") or "").strip()
                if not ck or not slug:
                    continue
                cur.execute(
                    """
                    UPDATE "CorpusArticle" AS ca
                    SET "forumCategoryId" = fc."id"
                    FROM "ForumCategory" AS fc
                    WHERE ca."corpusKey" = %s AND fc."slug" = %s
                    """,
                    (ck, slug),
                )
        conn.commit()
        print("[info] 已同步 CorpusArticle.forumCategoryId（按专栏 slug 与 corpusKey）")
    finally:
        conn.close()


def main() -> None:
    load_env_file()

    ap = argparse.ArgumentParser(description="抓取全文库并写入数据库（支持断点续跑）")
    ap.add_argument("--skip-vue", action="store_true", help="不抓 vue3js 面试站")
    ap.add_argument("--skip-shanyue", action="store_true", help="不抓山月 deploy 页")
    ap.add_argument("--delay-ms", type=int, default=280, help="vue3js 逐页间隔（毫秒）")
    ap.add_argument("--write-json", action="store_true", help="同时写入 scripts/corpus-articles.generated.json")
    ap.add_argument(
        "--no-resume",
        action="store_true",
        help="不加载已有 checkpoint（仍会在抓取过程中写入新 checkpoint）",
    )
    ap.add_argument(
        "--keep-checkpoint",
        action="store_true",
        help="成功后仍保留 checkpoint 文件（默认成功后会删除）",
    )
    args = ap.parse_args()

    ckpt_path = checkpoint_path()
    if args.no_resume and ckpt_path.is_file():
        ckpt_path.unlink()
        print("[info] 已按 --no-resume 删除旧 checkpoint")

    checkpoint_rows: list[dict] = [] if args.no_resume else load_checkpoint()
    shanyue_kept: dict | None = next(
        (a for a in checkpoint_rows if (a.get("corpusKey") or "") == "shanyue-deploy"),
        None,
    )
    vue_existing: dict[str, dict] = {
        (a.get("sourceUrl") or "").strip(): dict(a)
        for a in checkpoint_rows
        if (a.get("corpusKey") or "") == "vue3js-interview" and (a.get("sourceUrl") or "").strip()
    }

    articles: list[dict] = []

    if not args.skip_vue:

        def snapshot_vue(vue_out: list[dict]) -> list[dict]:
            out = list(vue_out)
            if shanyue_kept:
                out = out + [dict(shanyue_kept)]
            return out

        def on_after_page(vue_out: list[dict]) -> None:
            save_checkpoint(snapshot_vue(vue_out))

        def on_progress(idx: int, total: int, url: str, from_cache: bool) -> None:
            tag = "缓存" if from_cache else "抓取"
            if idx == 1 or idx == total or idx % 10 == 0:
                print(f"[vue3js] {tag} 进度 {idx}/{total}  {url[:72]}...")

        vue_list = fetch_vue_articles(
            args.delay_ms,
            existing_by_url=vue_existing,
            on_after_page=on_after_page,
            on_progress=on_progress,
        )
        articles.extend(vue_list)

    if not args.skip_shanyue:
        row = fetch_shanyue_deploy()
        if row:
            articles.append(row)
        elif shanyue_kept:
            articles.append(dict(shanyue_kept))
            print("[warn] 山月 deploy 在线抓取失败，沿用上次的 checkpoint 条目")

    if not articles:
        raise SystemExit("未抓取到任何文章，已中止写入数据库")

    if args.write_json:
        out_path = _SCRIPT_DIR / "corpus-articles.generated.json"
        out_path.write_text(articles_to_json_payload(articles, generated_by="corpus_seed.py"), encoding="utf-8")
        print(f"已写入 JSON: {out_path}")

    n = upsert_corpus_articles(articles)
    print(f"已导入 / 更新 {n} 条 CorpusArticle（Python + PostgreSQL）。")
    try:
        sync_corpus_forum_category_ids()
    except Exception as e:
        print(f"[warn] forumCategoryId 同步失败（请先执行 prisma migrate 并确保 ForumCategory 已存在）: {e}")

    if not args.keep_checkpoint and ckpt_path.is_file():
        ckpt_path.unlink()
        print(f"[info] 已删除断点文件 {CHECKPOINT_NAME}")


if __name__ == "__main__":
    main()
