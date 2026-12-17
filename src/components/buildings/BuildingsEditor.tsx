"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/fetcher";
import { BUILDING_COLORS, FLAT_TYPES, FLAT_TYPE_LABEL, LIMITS, type FlatTypeValue } from "@/lib/constants";
import type { ProjectDTO } from "@/types";
import { Skyline } from "./Skyline";

type Row = { key: string; id?: string; name: string; floors: number; perFloor: number; flatType: FlatTypeValue; color: string };
type Lost = { number: string; status: string }[];

const toRows = (p: ProjectDTO): Row[] =>
  p.buildings.map((b) => ({ key: b.id, id: b.id, name: b.name, floors: b.floors, perFloor: b.perFloor, flatType: b.flatType, color: b.color }));

const nextName = (rows: Row[]) => {
  for (let i = 0; i < 26; i++) {
    const n = String.fromCharCode(65 + i);
    if (!rows.some((r) => r.name.toUpperCase() === n)) return n;
  }
  return `T${rows.length + 1}`;
};

const clamp = (v: number, lo: number, hi: number) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : lo);

export function BuildingsEditor({ project, canEdit }: { project: ProjectDTO; canEdit: boolean }) {
  const router = useRouter();
  const [meta, setMeta] = useState({ name: project.name, location: project.location ?? "" });
  const [rows, setRows] = useState<Row[]>(() => {
    const r = toRows(project);
    return r.length ? r : [{ key: "new-0", name: "A", floors: 12, perFloor: 4, flatType: "BHK2", color: BUILDING_COLORS[0] }];
  });
  const [baseline, setBaseline] = useState(() => JSON.stringify({ meta, rows: toRows(project) }));
  const [error, setError] = useState<string | null>(null);
  const [lost, setLost] = useState<Lost | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const dirty = JSON.stringify({ meta, rows }) !== baseline;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const stats = useMemo(
    () => ({
      buildings: rows.length,
      tallest: rows.reduce((m, r) => Math.max(m, r.floors), 0),
      flats: rows.reduce((s, r) => s + r.floors * r.perFloor, 0),
    }),
    [rows],
  );

  const dupNames = useMemo(() => {
    const seen = new Map<string, number>();
    rows.forEach((r) => seen.set(r.name.trim().toLowerCase(), (seen.get(r.name.trim().toLowerCase()) ?? 0) + 1));
    return new Set([...seen].filter(([, n]) => n > 1).map(([k]) => k));
  }, [rows]);

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function addRow() {
    if (rows.length >= LIMITS.buildings) return;
    const last = rows[rows.length - 1];
    setRows([
      ...rows,
      {
        key: `new-${Date.now()}`,
        name: nextName(rows),
        floors: last?.floors ?? 12,
        perFloor: last?.perFloor ?? 4,
        flatType: last?.flatType ?? "BHK2",
        color: BUILDING_COLORS[rows.length % BUILDING_COLORS.length],
      },
    ]);
  }

  async function save(confirm = false) {
    setError(null);
    if (!meta.name.trim()) return setError("Residency name is required");
    if (rows.some((r) => !r.name.trim())) return setError("Every building needs a name");
    if (dupNames.size) return setError("Building names must be unique");
    setBusy(true);
    try {
      if (meta.name !== project.name || meta.location !== (project.location ?? "")) {
        await api(`/api/projects/${project.id}`, { method: "PATCH", body: meta });
      }
      const saved = await api<ProjectDTO>(`/api/projects/${project.id}/buildings`, {
        method: "PUT",
        body: {
          confirm,
          buildings: rows.map(({ id, name, floors, perFloor, flatType, color }) => ({ id, name: name.trim(), floors, perFloor, flatType, color })),
        },
      });
      const fresh = toRows(saved);
      setRows(fresh);
      setBaseline(JSON.stringify({ meta, rows: fresh }));
      setLost(null);
      setSavedAt(Date.now());
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && err.body.data) {
        setLost((err.body.data as { lost: Lost }).lost);
      } else setError(err instanceof ApiError ? err.message : "Could not save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <label className="field min-w-56 flex-1">
          <span>Residency name</span>
          <input className="input text-lg font-semibold" value={meta.name} disabled={!canEdit} onChange={(e) => setMeta({ ...meta, name: e.target.value })} />
        </label>
        <label className="field min-w-56 flex-1">
          <span>Location</span>
          <input className="input" value={meta.location} disabled={!canEdit} onChange={(e) => setMeta({ ...meta, location: e.target.value })} />
        </label>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          ["Buildings", stats.buildings],
          ["Tallest", `${stats.tallest} floors`],
          ["Total flats", stats.flats],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <p className="text-xs text-muted">{k}</p>
            <p className="tabular text-xl font-bold">{v}</p>
          </div>
        ))}
      </div>

      <Skyline buildings={rows} />

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Building</th>
              <th className="px-2 py-3 font-medium">Floors</th>
              <th className="px-2 py-3 font-medium">Flats / floor</th>
              <th className="px-2 py-3 font-medium">Flat type</th>
              <th className="px-2 py-3 font-medium">Colour</th>
              <th className="px-2 py-3 text-right font-medium">Total flats</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.key}>
                <td className="px-4 py-2">
                  <input
                    className="input w-24"
                    value={r.name}
                    maxLength={10}
                    disabled={!canEdit}
                    aria-label="Building name"
                    aria-invalid={!r.name.trim() || dupNames.has(r.name.trim().toLowerCase())}
                    onChange={(e) => update(r.key, { name: e.target.value })}
                  />
                </td>
                <td className="px-2 py-2">
                  <input
                    type="number"
                    className="input w-20"
                    min={1}
                    max={LIMITS.floors}
                    value={r.floors}
                    disabled={!canEdit}
                    aria-label="Floors"
                    onChange={(e) => update(r.key, { floors: clamp(e.target.valueAsNumber, 1, LIMITS.floors) })}
                  />
                </td>
                <td className="px-2 py-2">
                  <input
                    type="number"
                    className="input w-20"
                    min={1}
                    max={LIMITS.perFloor}
                    value={r.perFloor}
                    disabled={!canEdit}
                    aria-label="Flats per floor"
                    onChange={(e) => update(r.key, { perFloor: clamp(e.target.valueAsNumber, 1, LIMITS.perFloor) })}
                  />
                </td>
                <td className="px-2 py-2">
                  <select
                    className="input w-32"
                    value={r.flatType}
                    disabled={!canEdit}
                    aria-label="Flat type"
                    onChange={(e) => update(r.key, { flatType: e.target.value as FlatTypeValue })}
                  >
                    {FLAT_TYPES.map((t) => (
                      <option key={t} value={t}>{FLAT_TYPE_LABEL[t]}</option>
                    ))}
                  </select>
                </td>
                <td className="px-2 py-2">
                  <input
                    type="color"
                    className="h-9 w-14 cursor-pointer rounded border border-line"
                    value={r.color}
                    disabled={!canEdit}
                    aria-label="Building colour"
                    onChange={(e) => update(r.key, { color: e.target.value })}
                  />
                </td>
                <td className="tabular px-2 py-2 text-right font-semibold">{r.floors * r.perFloor}</td>
                <td className="px-4 py-2 text-right">
                  {canEdit && (
                    <button
                      className="btn btn-danger"
                      disabled={rows.length <= 1}
                      onClick={() => setRows(rows.filter((x) => x.key !== r.key))}
                      aria-label={`Remove building ${r.name}`}
                    >
                      Remove
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {canEdit && (
          <div className="border-t border-line p-3">
            <button className="btn" onClick={addRow} disabled={rows.length >= LIMITS.buildings}>
              + Add building {rows.length >= LIMITS.buildings && `(max ${LIMITS.buildings})`}
            </button>
          </div>
        )}
      </div>

      {lost && (
        <div role="alertdialog" aria-labelledby="lost-title" className="card border-booked bg-[#fff8e8] p-5">
          <h2 id="lost-title" className="font-bold">This will delete {lost.length} booked or sold flat{lost.length > 1 ? "s" : ""}</h2>
          <p className="mt-1 text-sm text-muted">
            {lost.slice(0, 20).map((f) => `${f.number} (${f.status.toLowerCase()})`).join(", ")}
            {lost.length > 20 && ` and ${lost.length - 20} more`}
          </p>
          <div className="mt-4 flex gap-2">
            <button className="btn" onClick={() => setLost(null)}>Cancel</button>
            <button className="btn btn-primary" style={{ background: "var(--color-sold)", borderColor: "var(--color-sold)" }} onClick={() => save(true)} disabled={busy}>Delete them and save</button>
          </div>
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur">
        {error && <p className="error mr-auto">{error}</p>}
        {!error && dirty && <p className="mr-auto text-sm text-booked">Unsaved changes</p>}
        {!error && !dirty && savedAt && <p className="mr-auto text-sm text-muted">All changes saved</p>}
        {canEdit ? (
          <button className="btn btn-primary" onClick={() => save(false)} disabled={busy || !dirty}>
            {busy ? "Saving…" : "Save buildings"}
          </button>
        ) : (
          <p className="mr-auto text-sm text-muted">You can view buildings but not change them.</p>
        )}
        {dirty ? (
          <span className="btn opacity-50" title="Save first">View in 3D →</span>
        ) : (
          <Link href={`/projects/${project.id}/residency`} className="btn">View in 3D →</Link>
        )}
      </div>
    </div>
  );
}
