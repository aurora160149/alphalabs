-- 全文库（专栏）条目：社区侧评论与收藏
CREATE TABLE "CorpusComment" (
    "id" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "corpusArticleId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,

    CONSTRAINT "CorpusComment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CorpusBookmark" (
    "id" TEXT NOT NULL,
    "corpusArticleId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CorpusBookmark_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CorpusComment_corpusArticleId_createdAt_idx" ON "CorpusComment"("corpusArticleId", "createdAt");
CREATE INDEX "CorpusComment_authorId_createdAt_idx" ON "CorpusComment"("authorId", "createdAt");

CREATE UNIQUE INDEX "CorpusBookmark_corpusArticleId_userId_key" ON "CorpusBookmark"("corpusArticleId", "userId");
CREATE INDEX "CorpusBookmark_corpusArticleId_idx" ON "CorpusBookmark"("corpusArticleId");
CREATE INDEX "CorpusBookmark_userId_idx" ON "CorpusBookmark"("userId");

ALTER TABLE "CorpusComment" ADD CONSTRAINT "CorpusComment_corpusArticleId_fkey" FOREIGN KEY ("corpusArticleId") REFERENCES "CorpusArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CorpusComment" ADD CONSTRAINT "CorpusComment_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CorpusBookmark" ADD CONSTRAINT "CorpusBookmark_corpusArticleId_fkey" FOREIGN KEY ("corpusArticleId") REFERENCES "CorpusArticle"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CorpusBookmark" ADD CONSTRAINT "CorpusBookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
