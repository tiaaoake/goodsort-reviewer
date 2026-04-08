-- AlterTable
ALTER TABLE "Project" ADD COLUMN "currentCandidateUrl" TEXT;

-- Backfill from latest run per project (evaluation history)
UPDATE "Project"
SET "currentCandidateUrl" = (
  SELECT r."candidateUrl"
  FROM "Run" r
  WHERE r."projectId" = "Project"."id"
  ORDER BY r."runNumber" DESC
  LIMIT 1
)
WHERE EXISTS (SELECT 1 FROM "Run" r2 WHERE r2."projectId" = "Project"."id");
