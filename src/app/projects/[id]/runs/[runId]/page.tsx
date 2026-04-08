import fs from "node:fs/promises";
import path from "node:path";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArtifactType } from "@prisma/client";
import { RevisionPromptEditor } from "@/components/RevisionPromptEditor";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function artUrl(artifacts: { id: string; type: ArtifactType }[], type: ArtifactType) {
  const a = artifacts.find((x) => x.type === type);
  return a ? `/api/artifacts/${a.id}` : null;
}

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string; runId: string }>;
}) {
  const { id: projectId, runId } = await params;
  const run = await prisma.run.findFirst({
    where: { id: runId, projectId },
    include: {
      project: true,
      scorecard: true,
      issues: { orderBy: { severity: "asc" } },
      revisionPrompts: { orderBy: { createdAt: "desc" } },
      artifacts: true,
    },
  });
  if (!run) notFound();

  type SectionMapFile = {
    original?: { headings: string[] };
    candidate?: { headings: string[] };
  };

  const sectionArtifact = run.artifacts.find((a) => a.type === ArtifactType.section_map);
  let sectionMap: SectionMapFile | null = null;
  if (sectionArtifact) {
    try {
      const raw = await fs.readFile(path.join(process.cwd(), sectionArtifact.path), "utf8");
      sectionMap = JSON.parse(raw) as SectionMapFile;
    } catch {
      sectionMap = null;
    }
  }

  const desktopO = artUrl(run.artifacts, ArtifactType.desktop_screenshot_original);
  const desktopC = artUrl(run.artifacts, ArtifactType.desktop_screenshot_candidate);
  const mobileO = artUrl(run.artifacts, ArtifactType.mobile_screenshot_original);
  const mobileC = artUrl(run.artifacts, ArtifactType.mobile_screenshot_candidate);

  const revision =
    run.revisionPrompts.find((r) => r.promptType === "auto_generated") ?? run.revisionPrompts[0];

  const reconciliation = run.reconciliationJson ? JSON.parse(run.reconciliationJson) : null;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <Link href={`/projects/${projectId}`} className="text-sm text-zinc-500 hover:text-zinc-300">
        ← {run.project.businessName}
      </Link>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">
          Run #{run.runNumber} · {run.pipelineStatus}
        </h1>
        <a
          href={`/api/runs/${run.id}/export`}
          className="text-sm text-emerald-400 hover:underline"
          download
        >
          Export JSON
        </a>
      </div>
      <p className="mt-1 font-mono text-xs text-zinc-500 break-all">{run.candidateUrl}</p>
      {run.errorMessage && (
        <p className="mt-4 rounded-lg border border-red-900 bg-red-950/40 px-3 py-2 text-sm text-red-300">
          {run.errorMessage}
        </p>
      )}

      {run.pipelineStatus === "complete" && run.scorecard && (
        <>
          <section className="mt-8 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
            <h2 className="text-sm font-medium text-zinc-300">Evaluation</h2>
            <div className="mt-3 flex flex-wrap gap-4 text-sm">
              <span>
                Decision:{" "}
                <strong className="text-emerald-400">{run.decision ?? "—"}</strong>
              </span>
              <span>
                Prospect-safe:{" "}
                <strong>{run.prospectSafe === null ? "—" : run.prospectSafe ? "yes" : "no"}</strong>
              </span>
              <span>
                Overall: <strong>{run.overallScore?.toFixed(2) ?? "—"}</strong>
              </span>
            </div>
            {reconciliation?.overridden && (
              <p className="mt-2 text-xs text-amber-400">
                Server reconciliation applied: {reconciliation.reasons?.join(" ") ?? ""}
              </p>
            )}
          </section>

          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium text-zinc-300">Scorecard (1–5)</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(
                [
                  ["Brand closeness", run.scorecard.brandCloseness],
                  ["Visual uplift", run.scorecard.visualUplift],
                  ["Mobile usability", run.scorecard.mobileUsability],
                  ["Information hierarchy", run.scorecard.informationHierarchy],
                  ["CTA clarity", run.scorecard.ctaClarity],
                  ["Trust / credibility", run.scorecard.trustCredibility],
                  ["Content plausibility", run.scorecard.contentPlausibility],
                  ["Local service relevance", run.scorecard.localServiceRelevance],
                  ["Section consistency", run.scorecard.sectionConsistency],
                  ["Over-design risk", run.scorecard.overDesignRisk],
                  ["Prospect-send readiness", run.scorecard.prospectSendReadiness],
                ] as const
              ).map(([label, v]) => (
                <div key={label} className="rounded border border-zinc-800 px-3 py-2 text-sm">
                  <div className="text-zinc-500">{label}</div>
                  <div className="text-lg font-semibold text-zinc-100">{v}</div>
                </div>
              ))}
            </div>
          </section>

          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium text-zinc-300">Issues</h2>
            <ul className="space-y-3">
              {run.issues.length === 0 ? (
                <li className="text-sm text-zinc-500">No issues recorded.</li>
              ) : (
                run.issues.map((issue) => (
                  <li
                    key={issue.id}
                    className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-3 text-sm"
                  >
                    <div className="flex flex-wrap gap-2 text-xs text-zinc-500">
                      <span className="uppercase text-amber-500">{issue.severity}</span>
                      <span>{issue.category}</span>
                      <span>
                        {issue.pageName} / {issue.sectionName}
                      </span>
                    </div>
                    <p className="mt-1 font-medium text-zinc-200">{issue.problem}</p>
                    <p className="mt-1 text-zinc-400">{issue.evidence}</p>
                    <p className="mt-2 text-zinc-300">
                      <span className="text-zinc-500">Fix:</span> {issue.fixInstruction}
                    </p>
                  </li>
                ))
              )}
            </ul>
          </section>

          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium text-zinc-300">Revision prompt (Lovable)</h2>
            {revision ? (
              <RevisionPromptEditor runId={run.id} initialText={revision.promptText} />
            ) : (
              <p className="text-sm text-zinc-500">No revision prompt generated.</p>
            )}
          </section>

          <section className="mt-8">
            <h2 className="mb-3 text-sm font-medium text-zinc-300">Comparison</h2>
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Desktop</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {desktopO && (
                    <figure>
                      <figcaption className="mb-1 text-xs text-zinc-500">Original</figcaption>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={desktopO} alt="Original desktop" className="w-full rounded border border-zinc-800" />
                    </figure>
                  )}
                  {desktopC && (
                    <figure>
                      <figcaption className="mb-1 text-xs text-zinc-500">Candidate</figcaption>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={desktopC} alt="Candidate desktop" className="w-full rounded border border-zinc-800" />
                    </figure>
                  )}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-xs uppercase tracking-wide text-zinc-500">Mobile</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  {mobileO && (
                    <figure>
                      <figcaption className="mb-1 text-xs text-zinc-500">Original</figcaption>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mobileO} alt="Original mobile" className="w-full rounded border border-zinc-800" />
                    </figure>
                  )}
                  {mobileC && (
                    <figure>
                      <figcaption className="mb-1 text-xs text-zinc-500">Candidate</figcaption>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={mobileC} alt="Candidate mobile" className="w-full rounded border border-zinc-800" />
                    </figure>
                  )}
                </div>
              </div>
            </div>
          </section>

          {sectionMap && (
            <section className="mt-8">
              <h2 className="mb-3 text-sm font-medium text-zinc-300">Section headings</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs text-zinc-500">Original</h3>
                  <ul className="mt-1 list-inside list-disc text-sm text-zinc-400">
                    {(sectionMap.original?.headings ?? []).slice(0, 40).map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="text-xs text-zinc-500">Candidate</h3>
                  <ul className="mt-1 list-inside list-disc text-sm text-zinc-400">
                    {(sectionMap.candidate?.headings ?? []).slice(0, 40).map((h) => (
                      <li key={h}>{h}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {run.pipelineStatus === "complete" && !run.scorecard && (
        <p className="mt-8 text-sm text-zinc-500">Run completed without scorecard data.</p>
      )}
    </main>
  );
}
