import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function InsightsPage() {
  const issues = await prisma.issue.groupBy({
    by: ["category"],
    _count: { category: true },
    orderBy: { _count: { category: "desc" } },
    take: 20,
  });

  const byIndustry = await prisma.project.groupBy({
    by: ["industry"],
    _count: { id: true },
    where: { industry: { not: null } },
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-2xl font-semibold">Insights</h1>
      <p className="mt-1 text-sm text-zinc-400">
        Aggregated issue categories (v1). Full prompt-insight workflow and master-prompt suggestions are planned for
        v2.
      </p>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-zinc-300">Top issue categories</h2>
        <ul className="mt-3 space-y-2">
          {issues.length === 0 ? (
            <li className="text-sm text-zinc-500">No issues yet — run a few evaluations first.</li>
          ) : (
            issues.map((row) => (
              <li key={row.category} className="flex justify-between rounded border border-zinc-800 px-3 py-2 text-sm">
                <span>{row.category}</span>
                <span className="text-zinc-500">{row._count.category}</span>
              </li>
            ))
          )}
        </ul>
      </section>

      <section className="mt-8">
        <h2 className="text-sm font-medium text-zinc-300">Projects by industry (where set)</h2>
        <ul className="mt-3 space-y-2">
          {byIndustry.length === 0 ? (
            <li className="text-sm text-zinc-500">—</li>
          ) : (
            byIndustry.map((row) => (
              <li key={row.industry ?? "x"} className="flex justify-between rounded border border-zinc-800 px-3 py-2 text-sm">
                <span>{row.industry}</span>
                <span className="text-zinc-500">{row._count.id}</span>
              </li>
            ))
          )}
        </ul>
      </section>

      <p className="mt-8 text-sm text-zinc-500">
        <Link href="/prompts" className="text-emerald-400 hover:underline">
          Prompt registry
        </Link>{" "}
        · tune evaluator and track versions.
      </p>
    </main>
  );
}
