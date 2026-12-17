"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/fetcher";

type Member = { id: string; email: string; name: string | null; role: string };

export function TeamCard({ initial, canManage }: { initial: Member[]; canManage: boolean }) {
  const [members, setMembers] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    setBusy(true);
    setError(null);
    try {
      const m = await api<Member>("/api/company/users", {
        method: "POST",
        body: { name: fd.get("name"), email: fd.get("email"), password: fd.get("password"), role: fd.get("role") },
      });
      setMembers((list) => [...list, m]);
      form.reset();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not add the user");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card mt-6 p-6">
      <h2 className="text-lg font-bold">Team</h2>
      <p className="text-sm text-muted">Admins edit buildings, sales staff change flat status, viewers only look.</p>
      <ul className="mt-4 divide-y divide-line text-sm">
        {members.map((m) => (
          <li key={m.id} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate">
              <span className="font-medium">{m.name ?? m.email}</span> <span className="text-muted">{m.email}</span>
            </span>
            <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold">{m.role}</span>
          </li>
        ))}
      </ul>
      {canManage && (
        <form onSubmit={add} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto_auto]">
          <input name="name" required placeholder="Name" className="input" aria-label="Name" />
          <input name="email" type="email" required placeholder="Email" className="input" aria-label="Email" />
          <input name="password" type="password" required minLength={8} placeholder="Temporary password" className="input" aria-label="Temporary password" autoComplete="new-password" />
          <select name="role" className="input" aria-label="Role" defaultValue="SALES">
            <option value="ADMIN">Admin</option>
            <option value="SALES">Sales</option>
            <option value="VIEWER">Viewer</option>
          </select>
          <button className="btn btn-primary" disabled={busy}>Add</button>
          {error && <p className="error sm:col-span-5">{error}</p>}
        </form>
      )}
    </section>
  );
}
