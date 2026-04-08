import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { PromptName } from "@prisma/client";

export async function GET() {
  const prompts = await prisma.promptVersion.findMany({
    orderBy: [{ promptName: "asc" }, { createdAt: "desc" }],
  });
  return NextResponse.json(prompts);
}

export async function POST(req: Request) {
  const body = await req.json();
  const { promptName, versionLabel, promptText, active, notes } = body;
  if (!promptName || !versionLabel || !promptText) {
    return NextResponse.json({ error: "promptName, versionLabel, promptText required" }, { status: 400 });
  }
  if (!Object.values(PromptName).includes(promptName)) {
    return NextResponse.json({ error: "Invalid promptName" }, { status: 400 });
  }

  const created = await prisma.$transaction(async (tx) => {
    if (active) {
      await tx.promptVersion.updateMany({
        where: { promptName: promptName as PromptName, active: true },
        data: { active: false },
      });
    }
    return tx.promptVersion.create({
      data: {
        promptName: promptName as PromptName,
        versionLabel,
        promptText,
        active: Boolean(active),
        notes: notes ?? null,
      },
    });
  });

  return NextResponse.json(created);
}
