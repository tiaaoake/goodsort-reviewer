import { prisma } from "@/lib/db";
import { PromptRegistryForm } from "@/components/PromptRegistryForm";

export const dynamic = "force-dynamic";

export default async function PromptsPage() {
  const prompts = await prisma.promptVersion.findMany({
    orderBy: [{ promptName: "asc" }, { createdAt: "desc" }],
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Prompt registry</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Version Master Prompt A, evaluator, and revision templates. Activating a prompt deactivates others of the same
        name.
      </p>

      <div className="mt-8 overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Version</th>
              <th className="px-4 py-3 font-medium">Active</th>
              <th className="px-4 py-3 font-medium">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {prompts.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-mono text-xs text-emerald-400">{p.promptName}</td>
                <td className="px-4 py-3">{p.versionLabel}</td>
                <td className="px-4 py-3">{p.active ? "yes" : "no"}</td>
                <td className="px-4 py-3 text-zinc-500">{p.createdAt.toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-10">
        <h2 className="text-lg font-medium">Add prompt version</h2>
        <PromptRegistryForm />
      </div>
    </main>
  );
}
