import fs from "node:fs/promises";
import path from "node:path";

export function getRunDir(projectId: string, runId: string): string {
  return path.join(process.cwd(), "storage", "projects", projectId, runId);
}

export async function ensureRunDir(projectId: string, runId: string): Promise<string> {
  const dir = getRunDir(projectId, runId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export function relativeArtifactPath(projectId: string, runId: string, filename: string): string {
  return path.join("storage", "projects", projectId, runId, filename);
}

export async function readArtifactFile(relativePath: string): Promise<Buffer> {
  const abs = path.join(process.cwd(), relativePath);
  return fs.readFile(abs);
}
