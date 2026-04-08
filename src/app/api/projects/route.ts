import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { assertHttpUrl } from "@/lib/url";

export async function GET() {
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
  return NextResponse.json(projects);
}

export async function POST(req: Request) {
  const body = await req.json();
  const {
    businessName,
    originalUrl,
    industry,
    location,
    packageTier,
    notes,
    defaultMasterPromptVersionId,
    currentCandidateUrl,
  } = body;

  if (!businessName || typeof businessName !== "string") {
    return NextResponse.json({ error: "businessName required" }, { status: 400 });
  }
  if (!originalUrl || typeof originalUrl !== "string") {
    return NextResponse.json({ error: "originalUrl required" }, { status: 400 });
  }
  let currentHref: string | null = null;
  if (currentCandidateUrl != null && String(currentCandidateUrl).trim() !== "") {
    try {
      currentHref = assertHttpUrl(String(currentCandidateUrl)).href;
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Bad candidate URL" }, { status: 400 });
    }
  }

  try {
    assertHttpUrl(originalUrl);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Bad URL" }, { status: 400 });
  }

  const project = await prisma.project.create({
    data: {
      businessName,
      originalUrl: assertHttpUrl(originalUrl).href,
      industry: industry ?? null,
      location: location ?? null,
      packageTier: packageTier ?? null,
      notes: notes ?? null,
      defaultMasterPromptVersionId: defaultMasterPromptVersionId ?? null,
      currentCandidateUrl: currentHref,
    },
  });
  return NextResponse.json(project);
}
