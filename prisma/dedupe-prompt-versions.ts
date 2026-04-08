import { PrismaClient } from "@prisma/client";

/**
 * Merges duplicate PromptVersion rows that share the same (promptName, versionLabel).
 * Keeps the oldest row by createdAt; reassigns FKs from duplicates to the keeper, then deletes duplicates.
 */
export async function dedupePromptVersions(prisma: PrismaClient): Promise<number> {
  const all = await prisma.promptVersion.findMany({
    orderBy: { createdAt: "asc" },
  });

  const groups = new Map<string, typeof all>();
  for (const row of all) {
    const key = `${row.promptName}\0${row.versionLabel}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }

  let deleted = 0;
  for (const [, rows] of groups) {
    if (rows.length <= 1) continue;
    const keeper = rows[0]!;
    const dupes = rows.slice(1);
    for (const d of dupes) {
      await prisma.project.updateMany({
        where: { defaultMasterPromptVersionId: d.id },
        data: { defaultMasterPromptVersionId: keeper.id },
      });
      await prisma.run.updateMany({
        where: { masterPromptVersionId: d.id },
        data: { masterPromptVersionId: keeper.id },
      });
      await prisma.promptInsight.updateMany({
        where: { promptVersionId: d.id },
        data: { promptVersionId: keeper.id },
      });
      await prisma.promptVersion.delete({ where: { id: d.id } });
      deleted++;
    }
  }
  return deleted;
}
