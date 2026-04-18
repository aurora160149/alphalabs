-- 列表/合并流排序：文库按 createdAt DESC；已发布帖按 status + createdAt
CREATE INDEX IF NOT EXISTS "CorpusArticle_createdAt_idx" ON "CorpusArticle"("createdAt");
CREATE INDEX IF NOT EXISTS "Post_status_createdAt_idx" ON "Post"("status", "createdAt");
