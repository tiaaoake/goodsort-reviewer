import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { RevisionPromptType } from "@prisma/client";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id: runId } = await ctx.params;
  const run = await prisma.run.findUnique({ where: { id: runId } });
  if (!run) return NextResponse.json({ error: "Run not found" }, { status: 404 });

  const body = await req.json();
  const { promptText, notes } = body;
  if (!promptText || typeof promptText !== "string") {
    return NextResponse.json({ error: "promptText required" }, { status: 400 });
  }

  const rp = await prisma.revisionPrompt.create({
    data: {
      runId,
      promptText,
      promptType: RevisionPromptType.edited_by_human,
      notes: notes ?? null,
    },
  });
  return NextResponse.json(rp);
}
