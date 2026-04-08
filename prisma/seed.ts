import "dotenv/config";
import { PrismaClient, PromptName } from "@prisma/client";
import { dedupePromptVersions } from "./dedupe-prompt-versions";

const prisma = new PrismaClient();

const PLACEHOLDER_LABEL = "v0-placeholder";

type PlaceholderDef = {
  promptName: PromptName;
  notes: string;
  promptText: string;
};

const PLACEHOLDERS: PlaceholderDef[] = [
  {
    promptName: PromptName.evaluator_prompt,
    notes: "Replace with your production evaluator prompt in Prompt Registry.",
    promptText: `You are an expert evaluator of small-business website redesigns for cold outreach.
Score honestly against the rubric (1-5). Optimize for prospect-safe: credible and compelling enough to send, not pixel perfection.
Output ONLY valid JSON matching the required schema. No markdown.`,
  },
  {
    promptName: PromptName.revision_template,
    notes: "Optional template for human edits; auto revision uses issue list.",
    promptText: `Keep:\nFix:\nDo not change:\nConstraints:`,
  },
  {
    promptName: PromptName.master_prompt_a,
    notes: "Paste your real Master Prompt A from Lovable workflow.",
    promptText: "[Paste Master Prompt A here]",
  },
];

/**
 * Idempotent: update existing (promptName + versionLabel) or create; ensures only this row is active per promptName.
 */
async function upsertPlaceholder(def: PlaceholderDef): Promise<string> {
  const existing = await prisma.promptVersion.findFirst({
    where: {
      promptName: def.promptName,
      versionLabel: PLACEHOLDER_LABEL,
    },
  });

  if (existing) {
    await prisma.$transaction([
      prisma.promptVersion.updateMany({
        where: { promptName: def.promptName, id: { not: existing.id } },
        data: { active: false },
      }),
      prisma.promptVersion.update({
        where: { id: existing.id },
        data: { active: true },
      }),
    ]);
    return existing.id;
  }

  await prisma.promptVersion.updateMany({
    where: { promptName: def.promptName },
    data: { active: false },
  });

  const created = await prisma.promptVersion.create({
    data: {
      promptName: def.promptName,
      versionLabel: PLACEHOLDER_LABEL,
      promptText: def.promptText,
      notes: def.notes,
      active: true,
    },
  });
  return created.id;
}

async function main() {
  const removed = await dedupePromptVersions(prisma);
  if (removed > 0) {
    console.log(`Deduped ${removed} duplicate PromptVersion row(s).`);
  }

  const ids: string[] = [];
  for (const def of PLACEHOLDERS) {
    const id = await upsertPlaceholder(def);
    ids.push(id);
  }

  console.log("Seed complete. Placeholder prompt ids (evaluator, revision, master):", ids.join(", "));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
