"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const NAMES = [
  { value: "master_prompt_a", label: "Master Prompt A" },
  { value: "evaluator_prompt", label: "Evaluator prompt" },
  { value: "revision_template", label: "Revision template" },
];

export function PromptRegistryForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/prompts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        promptName: fd.get("promptName"),
        versionLabel: fd.get("versionLabel"),
        promptText: fd.get("promptText"),
        active: fd.get("active") === "on",
        notes: fd.get("notes") || null,
      }),
    });
    setPending(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setError(j.error ?? "Failed");
      return;
    }
    e.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 max-w-2xl space-y-3">
      {error && <p className="text-sm text-red-400">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="block text-sm text-zinc-400">Prompt name</label>
          <select
            name="promptName"
            required
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
          >
            {NAMES.map((n) => (
              <option key={n.value} value={n.value}>
                {n.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-zinc-400">Version label</label>
          <input
            name="versionLabel"
            required
            placeholder="v1.1"
            className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm"
          />
        </div>
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Prompt text</label>
        <textarea
          name="promptText"
          required
          rows={8}
          className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 font-mono text-sm"
        />
      </div>
      <div>
        <label className="block text-sm text-zinc-400">Notes</label>
        <input name="notes" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm" />
      </div>
      <label className="flex items-center gap-2 text-sm text-zinc-400">
        <input type="checkbox" name="active" defaultChecked />
        Set as active for this prompt name
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
      >
        {pending ? "Saving…" : "Save prompt version"}
      </button>
    </form>
  );
}
