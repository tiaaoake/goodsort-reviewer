import { NewProjectForm } from "@/components/NewProjectForm";
import { prisma } from "@/lib/db";
import { PromptName } from "@prisma/client";

export default async function NewProjectPage() {
  const masterPrompts = await prisma.promptVersion.findMany({
    where: { promptName: PromptName.master_prompt_a },
    orderBy: { createdAt: "desc" },
    select: { id: true, versionLabel: true, promptName: true, active: true },
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-2 text-2xl font-semibold">New project</h1>
      <p className="mb-8 text-sm text-zinc-400">Enter business metadata and the original site URL.</p>
      <NewProjectForm masterPrompts={masterPrompts} />
    </main>
  );
}
