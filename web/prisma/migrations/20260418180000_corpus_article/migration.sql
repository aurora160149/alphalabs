-- CreateTable
CREATE TABLE "CorpusArticle" (
    "id" TEXT NOT NULL,
    "corpusKey" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "bodyMd" TEXT NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CorpusArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CorpusArticle_sourceUrl_key" ON "CorpusArticle"("sourceUrl");

-- CreateIndex
CREATE UNIQUE INDEX "CorpusArticle_corpusKey_slug_key" ON "CorpusArticle"("corpusKey", "slug");

-- CreateIndex
CREATE INDEX "CorpusArticle_corpusKey_sortOrder_idx" ON "CorpusArticle"("corpusKey", "sortOrder");
