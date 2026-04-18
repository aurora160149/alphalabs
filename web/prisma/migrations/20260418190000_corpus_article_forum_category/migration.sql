-- AlterTable
ALTER TABLE "CorpusArticle" ADD COLUMN "forumCategoryId" TEXT;

-- CreateIndex
CREATE INDEX "CorpusArticle_forumCategoryId_idx" ON "CorpusArticle"("forumCategoryId");

-- AddForeignKey
ALTER TABLE "CorpusArticle" ADD CONSTRAINT "CorpusArticle_forumCategoryId_fkey" FOREIGN KEY ("forumCategoryId") REFERENCES "ForumCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
