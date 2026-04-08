import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const run = await prisma.run.findUnique({
    where: { id },
    include: {
      project: true,
      scorecard: true,
      issues: { orderBy: [{ severity: "asc" }] },
      revisionPrompts: { orderBy: { createdAt: "desc" } },
      artifacts: true,
      masterPromptVersion: true,
    },
  });
  if (!run) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(run);
}
