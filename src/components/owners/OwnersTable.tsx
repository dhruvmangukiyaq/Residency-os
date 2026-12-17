"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { FLAT_STATUSES, FLAT_TYPE_LABEL, STATUS_LABEL } from "@/lib/constants";
import { money } from "@/lib/format";
import type { OwnerRow } from "@/types";
import { StatusChip } from "./StatusChip";

type ImportResult = { updated: number; errors: { line: number; message: string }[] };
const PAGE = 200;

export function OwnersTable({ projectId, rows, buildings, canEdit }: { projectId: string; rows: OwnerRow[]; buildings: string[]; canEdit: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [building, setBuilding] = useState("");
  const [status, setStatus] = useState("");
  const [owner, setOwner] = useState<"" | "with" | "missing">("");
  const [limit, setLimit] = useState(PAGE);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (!building || r.building === building) &&
        (!status || r.status === status) &&
        (owner !== "with" || r.ownerName) &&
        (owner !== "missing" || (!r.ownerName && r.status !== "AVAILABLE")) &&
        (!needle || [r.number, r.ownerName, r.ownerPhone, r.ownerEmail].some((v) => v?.toLowerCase().includes(needle))),
    );
  }, [rows, q, building, status, owner]);

  const withOwner = rows.filter((r) => r.ownerName).length;
  const missing = rows.filter((r) => r.status !== "AVAILABLE" && !r.ownerName).length;

  async function importCsv(file: File) {
    setImportError(null);
    setResult(null);
    if (file.size > 2 * 1024 * 1024) return setImportError("CSV must be 2 MB or smaller");
    setImporting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/owners`, { method: "POST", headers: { "Content-Type": "text/csv" }, body: await file.text() });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? "Import failed");
      setResult(body);
      router.refresh();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[
          ["Flats", rows.length],
          ["With owner details", withOwner],
          ["Booked/sold without owner", missing],
        ].map(([k, v]) => (
          <div key={k} className="card p-4">
            <p className="text-xs text-muted">{k}</p>
            <p className="tabular text-xl font-bold">{v}</p>
          </div>
        ))}
      </div>

      <section className="card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-sm font-bold">Add many owners at once</h2>
          <a className="btn" href={`/api/projects/${projectId}/owners?format=csv`}>Download CSV</a>
          {canEdit && (
            <label className="btn btn-primary cursor-pointer">
              {importing ? "Importing…" : "Import CSV"}
              <input
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                disabled={importing}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) importCsv(f);
                }}
              />
            </label>
          )}
        </div>
        <p className="mt-1 text-xs text-muted">
          Download the CSV, fill it in Excel or Google Sheets, then import it. Columns: flat, status, owner_name, owner_phone, alt_phone, email,
          address, booking_date (YYYY-MM-DD or DD/MM/YYYY), price, amount_paid, notes. Empty cells are left unchanged.
        </p>
        {importError && <p className="error mt-2">{importError}</p>}
        {result && (
          <div className="mt-2 text-sm" role="status">
            <p className="font-semibold">Updated {result.updated} flat{result.updated === 1 ? "" : "s"}.</p>
            {result.errors.length > 0 && (
              <ul className="mt-1 max-h-40 list-disc overflow-auto pl-5 text-xs text-sold">
                {result.errors.map((e) => (
                  <li key={e.line}>Line {e.line}: {e.message}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <input className="input" placeholder="Search flat, name, phone, email" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
        <select className="input" value={building} onChange={(e) => setBuilding(e.target.value)} aria-label="Building">
          <option value="">All buildings</option>
          {buildings.map((b) => <option key={b} value={b}>Building {b}</option>)}
        </select>
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {FLAT_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select className="input" value={owner} onChange={(e) => setOwner(e.target.value as typeof owner)} aria-label="Owner details">
          <option value="">Any owner details</option>
          <option value="with">Has owner details</option>
          <option value="missing">Booked/sold, owner missing</option>
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Flat</th>
              <th className="px-2 py-3 font-medium">Floor</th>
              <th className="px-2 py-3 font-medium">Type</th>
              <th className="px-2 py-3 font-medium">Status</th>
              <th className="px-2 py-3 font-medium">Owner</th>
              <th className="px-2 py-3 font-medium">Phone</th>
              <th className="px-2 py-3 text-right font-medium">Paid / Price</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.slice(0, limit).map((r) => (
              <tr key={r.id} className="hover:bg-paper">
                <td className="px-4 py-2 font-semibold">
                  <Link href={`/projects/${projectId}/flats/${r.id}`} className="hover:text-brand">{r.number}</Link>
                </td>
                <td className="tabular px-2 py-2">{r.floor}</td>
                <td className="px-2 py-2">{FLAT_TYPE_LABEL[r.type]}</td>
                <td className="px-2 py-2"><StatusChip status={r.status} /></td>
                <td className="max-w-48 truncate px-2 py-2">{r.ownerName ?? <span className="text-muted">—</span>}</td>
                <td className="px-2 py-2">{r.ownerPhone ?? <span className="text-muted">—</span>}</td>
                <td className="tabular px-2 py-2 text-right text-xs">{money(r.amountPaid)} / {money(r.price)}</td>
                <td className="px-4 py-2 text-right">
                  <Link href={`/projects/${projectId}/flats/${r.id}`} className="btn px-3 py-1">{canEdit ? "Open / edit" : "Open"}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && <p className="p-6 text-center text-sm text-muted">No flats match these filters.</p>}
        {filtered.length > limit && (
          <div className="border-t border-line p-3 text-center">
            <button className="btn" onClick={() => setLimit((l) => l + PAGE)}>Show more ({filtered.length - limit} left)</button>
          </div>
        )}
      </div>
    </div>
  );
}
