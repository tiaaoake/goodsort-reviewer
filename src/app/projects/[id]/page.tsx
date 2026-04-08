import Link from "next/link";
import { notFound } from "next/navigation";
import { RunAnalysisForm } from "@/components/RunAnalysisForm";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function fmtDate(d: Date) {
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export default async function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      runs: { orderBy: { runNumber: "desc" } },
      defaultMasterPromptVersion: true,
    },
  });
  if (!project) notFound();

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6">
        <Link href="/" className="text-sm text-zinc-500 hover:text-zinc-300">
          ← Dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">{project.businessName}</h1>
        <p className="mt-1 text-sm text-zinc-500">Original: {project.originalUrl}</p>
        {project.currentCandidateUrl && (
          <p className="mt-1 max-w-3xl break-all text-sm text-zinc-400">
            Current revision URL: {project.currentCandidateUrl}
          </p>
        )}
        <p className="mt-1 text-sm capitalize text-zinc-400">Status: {project.status.replace(/_/g, " ")}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/30 p-4">
            <h2 className="text-sm font-medium text-zinc-300">Metadata</h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-zinc-500">Industry</dt>
                <dd>{project.industry ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Location</dt>
                <dd>{project.location ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Package</dt>
                <dd>{project.packageTier ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Master prompt</dt>
                <dd>{project.defaultMasterPromptVersion?.versionLabel ?? "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-zinc-500">Stored revision URL</dt>
                <dd className="break-all text-zinc-300">{project.currentCandidateUrl ?? "—"}</dd>
              </div>
            </dl>
            {project.notes && (
              <p className="mt-3 text-sm text-zinc-400">
                <span className="text-zinc-500">Notes:</span> {project.notes}
              </p>
            )}
          </section>

          <section>
            <h2 className="mb-3 text-sm font-medium text-zinc-300">Runs</h2>
            <ul className="space-y-2">
              {project.runs.length === 0 ? (
                <li className="text-sm text-zinc-500">No runs yet.</li>
              ) : (
                project.runs.map((r) => (
                  <li key={r.id}>
                    <Link
                      href={`/projects/${project.id}/runs/${r.id}`}
                      className="block rounded-lg border border-zinc-800 px-3 py-2 hover:bg-zinc-900/80"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="font-mono text-sm text-emerald-400">
                          Run #{r.runNumber}
                          <span className="ml-2 font-sans text-zinc-500">{fmtDate(r.createdAt)}</span>
                        </span>
                        <span className="text-sm text-zinc-400">
                          {r.decision ?? r.pipelineStatus}
                          {r.overallScore != null && ` · ${r.overallScore.toFixed(2)}`}
                        </span>
                      </div>
                      <p className="mt-1 break-all font-mono text-xs text-zinc-500">{r.candidateUrl}</p>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </section>
        </div>

        <div>
          <RunAnalysisForm
            key={project.currentCandidateUrl ?? "no-candidate"}
            projectId={project.id}
            defaultMasterId={project.defaultMasterPromptVersionId}
            defaultCandidateUrl={project.currentCandidateUrl}
          />
        </div>
      </div>
    </main>
  );
}
