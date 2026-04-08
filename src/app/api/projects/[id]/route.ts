import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertHttpUrl } from "@/lib/url";
import { ProjectStatus } from "@prisma/client";

const PROJECT_STATUSES: ProjectStatus[] = [
  ProjectStatus.draft,
  ProjectStatus.in_review,
  ProjectStatus.prospect_safe,
  ProjectStatus.sent,
  ProjectStatus.won,
  ProjectStatus.lost,
  ProjectStatus.discarded,
];

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      runs: {
        orderBy: { runNumber: "desc" },
        include: {
          scorecard: true,
          issues: { orderBy: [{ severity: "asc" }] },
          revisionPrompts: { orderBy: { createdAt: "desc" } },
          artifacts: true,
        },
      },
      defaultMasterPromptVersion: true,
    },
  });
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(project);
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const body = await req.json();
  const { status, notes, defaultMasterPromptVersionId, currentCandidateUrl } = body;

  const data: {
    status?: ProjectStatus;
    notes?: string | null;
    defaultMasterPromptVersionId?: string | null;
    currentCandidateUrl?: string | null;
  } = {};
  if (status !== undefined) {
    if (!(PROJECT_STATUSES as readonly string[]).includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    data.status = status as ProjectStatus;
  }
  if (notes !== undefined) data.notes = notes;
  if (defaultMasterPromptVersionId !== undefined) data.defaultMasterPromptVersionId = defaultMasterPromptVersionId;
  if (currentCandidateUrl !== undefined) {
    if (currentCandidateUrl === null || String(currentCandidateUrl).trim() === "") {
      data.currentCandidateUrl = null;
    } else {
      try {
        data.currentCandidateUrl = assertHttpUrl(String(currentCandidateUrl)).href;
      } catch (e) {
        return NextResponse.json({ error: e instanceof Error ? e.message : "Bad candidate URL" }, { status: 400 });
      }
    }
  }

  const project = await prisma.project.update({
    where: { id },
    data,
  });
  return NextResponse.json(project);
}
