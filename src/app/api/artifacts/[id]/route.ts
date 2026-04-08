import { NextResponse } from "next/server";
import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/db";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const artifact = await prisma.artifact.findUnique({ where: { id } });
  if (!artifact) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const abs = path.join(process.cwd(), artifact.path);
  try {
    const buf = await fs.readFile(abs);
    const ext = path.extname(artifact.path).toLowerCase();
    const type =
      ext === ".png"
        ? "image/png"
        : ext === ".html"
          ? "text/html; charset=utf-8"
          : ext === ".json"
            ? "application/json"
            : ext === ".txt"
              ? "text/plain; charset=utf-8"
              : "application/octet-stream";
    return new NextResponse(buf, {
      headers: {
        "Content-Type": type,
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }
}
