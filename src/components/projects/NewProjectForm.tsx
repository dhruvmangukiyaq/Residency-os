"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/fetcher";

export function NewProjectForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    if (!name) return setError("Residency name is required");
    setBusy(true);
    setError(null);
    try {
      const p = await api<{ id: string }>("/api/projects", {
        method: "POST",
        body: { name, location: String(fd.get("location") ?? "") },
      });
      router.push(`/projects/${p.id}/buildings`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the residency");
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button className="btn btn-primary" onClick={() => setOpen(true)}>
        + New residency
      </button>
    );
  }
  return (
    <form onSubmit={create} className="card flex w-full flex-wrap items-end gap-3 p-4">
      <label className="field min-w-48 flex-1">
        <span>Residency name</span>
        <input name="name" className="input" placeholder="Shivam Residency" autoFocus />
      </label>
      <label className="field min-w-48 flex-1">
        <span>Location</span>
        <input name="location" className="input" placeholder="Vesu, Surat" />
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={() => setOpen(false)}>Cancel</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? "Creating…" : "Create"}</button>
      </div>
      {error && <p className="error w-full">{error}</p>}
    </form>
  );
}
