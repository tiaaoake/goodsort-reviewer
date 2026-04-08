import Link from "next/link";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default async function DashboardPage() {
  const projects = await prisma.project.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      runs: {
        orderBy: { runNumber: "desc" },
        take: 1,
        select: {
          decision: true,
          overallScore: true,
          prospectSafe: true,
          pipelineStatus: true,
          createdAt: true,
        },
      },
      _count: { select: { runs: true } },
    },
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Redesign jobs</h1>
          <p className="mt-1 text-sm text-zinc-400">
            Prospect-safe evaluation for Lovable redesigns — local only.
          </p>
        </div>
        <Link
          href="/projects/new"
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500"
        >
          New project
        </Link>
      </div>

      <div className="overflow-x-auto rounded-xl border border-zinc-800">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-zinc-800 bg-zinc-900/80 text-zinc-400">
            <tr>
              <th className="px-4 py-3 font-medium">Business</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Latest decision</th>
              <th className="px-4 py-3 font-medium">Score</th>
              <th className="px-4 py-3 font-medium">Runs</th>
              <th className="px-4 py-3 font-medium">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {projects.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                  No projects yet. Create one to paste original + candidate URLs.
                </td>
              </tr>
            ) : (
              projects.map((p) => {
                const latest = p.runs[0];
                return (
                  <tr key={p.id} className="hover:bg-zinc-900/50">
                    <td className="px-4 py-3">
                      <Link href={`/projects/${p.id}`} className="font-medium text-emerald-400 hover:underline">
                        {p.businessName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 capitalize text-zinc-300">{p.status.replace(/_/g, " ")}</td>
                    <td className="px-4 py-3 text-zinc-300">
                      {latest?.decision ?? "—"}
                      {latest?.pipelineStatus && latest.pipelineStatus !== "complete" && (
                        <span className="ml-2 text-xs text-amber-400">({latest.pipelineStatus})</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-zinc-300">
                      {latest?.overallScore != null ? latest.overallScore.toFixed(2) : "—"}
                    </td>
                    <td className="px-4 py-3 text-zinc-400">{p._count.runs}</td>
                    <td className="px-4 py-3 text-zinc-500">{fmtDate(p.updatedAt)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </main>
  );
}
