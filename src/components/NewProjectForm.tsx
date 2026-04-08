"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type PromptOpt = { id: string; versionLabel: string; promptName: string; active: boolean };

export function NewProjectForm({ masterPrompts }: { masterPrompts: PromptOpt[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const defaultMasterPromptVersionId = fd.get("masterPromptId") as string;
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
        businessName: fd.get("businessName"),
        originalUrl: fd.get("originalUrl"),
        industry: fd.get("industry") || null,
        location: fd.get("location") || null,
        packageTier: fd.get("packageTier") || null,
        notes: fd.get("notes") || null,
        defaultMasterPromptVersionId: defaultMasterPromptVersionId || null,
        currentCandidateUrl: (fd.get("currentCandidateUrl") as string)?.trim() || null,
      }),
    });
    setPending(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error ?? "Failed to create");
      return;
    }
    const p = await res.json();
    router.push(`/projects/${p.id}`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-xl space-y-4">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div>
        <label className="block text-sm text-zinc-400">Business name</label>
        <input
          name="businessName"
          required
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Original website URL</label>
        <input
          name="originalUrl"
          type="url"
          required
          placeholder="https://"
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Current revision / candidate URL (optional)</label>
        <input
          name="currentCandidateUrl"
          type="url"
          placeholder="https://…"
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
        />
        <p className="mt-1 text-xs text-zinc-500">Saved on the project so you do not have to re-enter it for each run.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-sm text-zinc-400">Industry / type</label>
          <input name="industry" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-sm text-zinc-400">Location / service area</label>
          <input name="location" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm" />
        </div>
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Package / tier</label>
        <input name="packageTier" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Notes / context</label>
        <textarea name="notes" rows={3} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm" />
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Master Prompt A version</label>
        <select
          name="masterPromptId"
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
          defaultValue=""
        >
          <option value="">None selected</option>
          {masterPrompts.map((m) => (
            <option key={m.id} value={m.id}>
              {m.versionLabel}
              {m.active ? " (active)" : ""}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        {pending ? "Creating…" : "Create project"}
      </button>
    </form>
  );
}
