"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function RunAnalysisForm({
  projectId,
  defaultMasterId,
  defaultCandidateUrl,
}: {
  projectId: string;
  defaultMasterId: string | null;
  /** Last revision URL from project (pre-fills the run form) */
  defaultCandidateUrl?: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [failedRunId, setFailedRunId] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setFailedRunId(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const candidateUrl = fd.get("candidateUrl") as string;
    const res = await fetch(`/api/projects/${projectId}/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        candidateUrl,
        masterPromptVersionId: defaultMasterId,
      }),
    });
    const rawText = await res.text();
    let data: {
      error?: string;
      message?: string;
      id?: string;
      run?: { id?: string; errorMessage?: string | null };
    } = {};
    try {
      data = rawText ? (JSON.parse(rawText) as typeof data) : {};
    } catch {
      setPending(false);
      setError(
        rawText.trim().slice(0, 800) || `Request failed (${res.status} ${res.statusText || ""})`.trim()
      );
      return;
    }
    setPending(false);
    if (!res.ok) {
      const fromApi = typeof data.error === "string" ? data.error : null;
      const fromRun = data.run?.errorMessage?.trim() || null;
      const fallback = typeof data.message === "string" ? data.message : null;
      const parts = [fromApi, fromRun, fallback].filter(Boolean);
      const msg =
        parts.length > 0
          ? parts.join(" — ")
          : `Analysis failed (${res.status}${res.statusText ? ` ${res.statusText}` : ""})`;
      setError(msg);
      if (data.run?.id) {
        setFailedRunId(data.run.id);
      }
      return;
    }
    if (!data.id) {
      setError("Unexpected response: missing run id.");
      return;
    }
    router.push(`/projects/${projectId}/runs/${data.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-900/40 p-4">
      <h2 className="text-sm font-medium text-zinc-200">Run analysis</h2>
      <p className="text-xs text-zinc-500">
        Paste the published Lovable candidate URL. This captures screenshots and runs the evaluator (requires{" "}
        <code className="text-zinc-400">OPENAI_API_KEY</code>).
      </p>
      {error && (
        <div className="space-y-2 text-sm text-red-400">
          <p className="whitespace-pre-wrap break-words">{error}</p>
          {failedRunId && (
            <a
              href={`/projects/${projectId}/runs/${failedRunId}`}
              className="inline-block text-emerald-400 underline hover:text-emerald-300"
            >
              Open failed run for details
            </a>
          )}
        </div>
      )}
      <input
        name="candidateUrl"
        type="url"
        required
        placeholder="https://…"
        defaultValue={defaultCandidateUrl ?? ""}
        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm"
      />
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        {pending ? "Running…" : "Run analysis"}
      </button>
    </form>
  );
}
