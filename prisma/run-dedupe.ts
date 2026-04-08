/**
 * Standalone: merge duplicate (promptName, versionLabel) rows without changing placeholder text.
 * Usage: npx tsx prisma/run-dedupe.ts
 */
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { dedupePromptVersions } from "./dedupe-prompt-versions";

const prisma = new PrismaClient();

dedupePromptVersions(prisma)
  .then((n) => {
    console.log(n === 0 ? "No duplicates found." : `Removed ${n} duplicate row(s).`);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
