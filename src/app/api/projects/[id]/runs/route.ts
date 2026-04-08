import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertHttpUrl } from "@/lib/url";
import { executeRunPipeline } from "@/lib/analysis/runPipeline";
import { PipelineStatus } from "@prisma/client";

export const maxDuration = 300;

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await ctx.params;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const body = await req.json();
  const { candidateUrl, masterPromptVersionId } = body;
  if (!candidateUrl || typeof candidateUrl !== "string") {
    return NextResponse.json({ error: "candidateUrl required" }, { status: 400 });
  }
  try {
    assertHttpUrl(candidateUrl);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Bad URL" }, { status: 400 });
  }

  const last = await prisma.run.findFirst({
    where: { projectId },
    orderBy: { runNumber: "desc" },
    select: { runNumber: true },
  });
  const runNumber = (last?.runNumber ?? 0) + 1;
  const candidateHref = assertHttpUrl(candidateUrl).href;

  const run = await prisma.$transaction(async (tx) => {
    const created = await tx.run.create({
      data: {
        projectId,
        runNumber,
        candidateUrl: candidateHref,
        masterPromptVersionId: masterPromptVersionId ?? project.defaultMasterPromptVersionId ?? null,
        pipelineStatus: PipelineStatus.pending,
      },
    });
    await tx.project.update({
      where: { id: projectId },
      data: { currentCandidateUrl: candidateHref },
    });
    return created;
  });

  try {
    await executeRunPipeline(run.id);
  } catch (e) {
    const updated = await prisma.run.findUnique({ where: { id: run.id } });
    return NextResponse.json(
      {
        error: e instanceof Error ? e.message : "Pipeline failed",
        run: updated,
      },
      { status: 500 }
    );
  }

  const full = await prisma.run.findUnique({
    where: { id: run.id },
    include: {
      scorecard: true,
      issues: true,
      revisionPrompts: true,
      artifacts: true,
    },
  });
  return NextResponse.json(full);
}
