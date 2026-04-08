"use client";

import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";

export function RevisionPromptEditor({ runId, initialText }: { runId: string; initialText: string }) {
  const [text, setText] = useState(initialText);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    setStatus(null);
    const res = await fetch(`/api/runs/${runId}/revision-prompt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ promptText: text }),
    });
    setPending(false);
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      setStatus(j.error ?? "Save failed");
      return;
    }
    setStatus("Saved edited revision prompt.");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <CopyButton text={text} />
        <button
          type="button"
          onClick={save}
          disabled={pending}
          className="rounded border border-zinc-600 px-2 py-1 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save as edited copy"}
        </button>
        {status && <span className="text-xs text-emerald-400">{status}</span>}
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={14}
        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-sm"
      />
    </div>
  );
}
