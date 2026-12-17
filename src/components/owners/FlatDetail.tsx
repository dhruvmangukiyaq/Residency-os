"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/fetcher";
import { FLAT_STATUSES, FLAT_TYPE_LABEL, STATUS_COLOR, STATUS_LABEL, type FlatStatusValue } from "@/lib/constants";
import { dateText, money } from "@/lib/format";
import type { OwnerRow } from "@/types";
import { StatusChip } from "./StatusChip";

export type HistoryItem = { id: string; from: FlatStatusValue; to: FlatStatusValue; by: string; at: string };

type Form = Record<"ownerName" | "ownerPhone" | "ownerAltPhone" | "ownerEmail" | "ownerAddress" | "bookingDate" | "price" | "amountPaid" | "notes", string>;

const toForm = (f: OwnerRow): Form => ({
  ownerName: f.ownerName ?? "",
  ownerPhone: f.ownerPhone ?? "",
  ownerAltPhone: f.ownerAltPhone ?? "",
  ownerEmail: f.ownerEmail ?? "",
  ownerAddress: f.ownerAddress ?? "",
  bookingDate: f.bookingDate ?? "",
  price: f.price == null ? "" : String(f.price),
  amountPaid: f.amountPaid == null ? "" : String(f.amountPaid),
  notes: f.notes ?? "",
});

const FIELDS: { key: keyof Form; label: string; type?: string; wide?: boolean }[] = [
  { key: "ownerName", label: "Owner name", wide: true },
  { key: "ownerPhone", label: "Phone", type: "tel" },
  { key: "ownerAltPhone", label: "Alternate phone", type: "tel" },
  { key: "ownerEmail", label: "Email", type: "email", wide: true },
  { key: "ownerAddress", label: "Address", wide: true },
  { key: "bookingDate", label: "Booking date", type: "date" },
  { key: "price", label: "Price (₹)", type: "number" },
  { key: "amountPaid", label: "Amount paid (₹)", type: "number" },
  { key: "notes", label: "Notes", wide: true },
];

type Props = {
  projectId: string;
  projectName: string;
  flat: OwnerRow & { areaSqft: number | null };
  history: HistoryItem[];
  canEdit: boolean;
  canSeeOwner: boolean;
};

export function FlatDetail({ projectId, projectName, flat: initial, history, canEdit, canSeeOwner }: Props) {
  const router = useRouter();
  const [flat, setFlat] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Form>(() => toForm(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<{ key?: string; msg: string } | null>(null);

  async function patch(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setFieldError(null);
    try {
      const saved = await api<OwnerRow>(`/api/flats/${flat.id}`, { method: "PATCH", body });
      setFlat((f) => ({ ...f, ...saved }));
      setForm(toForm(saved));
      router.refresh(); // reload history
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        const key = (err.body.path as string[] | undefined)?.[0];
        if (key && key in form) setFieldError({ key, msg: err.message });
        else setError(err.message);
      } else setError("Could not save. Check your connection.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function changeStatus(s: FlatStatusValue) {
    if (s === "AVAILABLE" && flat.ownerName && !window.confirm(`Mark ${flat.number} available? This removes ${flat.ownerName}'s details from the flat.`)) return;
    patch({ status: s });
  }

  async function saveOwner(e: React.FormEvent) {
    e.preventDefault();
    const num = (v: string) => (v.trim() === "" ? null : Number(v));
    const ok = await patch({
      ownerName: form.ownerName,
      ownerPhone: form.ownerPhone,
      ownerAltPhone: form.ownerAltPhone,
      ownerEmail: form.ownerEmail,
      ownerAddress: form.ownerAddress,
      bookingDate: form.bookingDate,
      price: num(form.price),
      amountPaid: num(form.amountPaid),
      notes: form.notes,
    });
    if (ok) setEditing(false);
  }

  const balance = flat.price != null ? flat.price - (flat.amountPaid ?? 0) : null;
  const phoneLink = (p: string | null) => (p ? <a className="text-brand" href={`tel:${p.replace(/[^\d+]/g, "")}`}>{p}</a> : "—");

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href={`/projects/${projectId}/residency`} className="btn">← 3D view</Link>
        {canSeeOwner && <Link href={`/projects/${projectId}/owners`} className="btn">All owners</Link>}
      </nav>

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted">{projectName}</p>
            <h1 className="tabular text-3xl font-bold">{flat.number}</h1>
            <p className="mt-1 text-sm text-muted">
              Building {flat.building} · Floor {flat.floor} · {FLAT_TYPE_LABEL[flat.type]}
              {flat.areaSqft ? ` · ${flat.areaSqft} sq ft` : ""}
            </p>
          </div>
          <StatusChip status={flat.status} />
        </div>
        {canEdit && (
          <div className="mt-4 grid max-w-md grid-cols-3 gap-2" role="group" aria-label="Change status">
            {FLAT_STATUSES.map((s) => {
              const active = flat.status === s;
              return (
                <button
                  key={s}
                  className="btn px-2"
                  disabled={busy || active}
                  aria-pressed={active}
                  onClick={() => changeStatus(s)}
                  style={active ? { background: STATUS_COLOR[s], borderColor: STATUS_COLOR[s], color: "white", opacity: 1 } : { borderColor: STATUS_COLOR[s] }}
                >
                  {STATUS_LABEL[s]}
                </button>
              );
            })}
          </div>
        )}
        {error && <p className="error mt-3" role="alert">{error}</p>}
      </section>

      {canSeeOwner ? (
        <section className="card p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">Owner details</h2>
            {canEdit && !editing && (
              <button className="btn" onClick={() => setEditing(true)}>{flat.ownerName ? "Edit" : "Add owner"}</button>
            )}
          </div>

          {editing ? (
            <form onSubmit={saveOwner} className="mt-4 grid gap-3 sm:grid-cols-2" noValidate>
              {FIELDS.map((f) => (
                <label key={f.key} className={`field ${f.wide ? "sm:col-span-2" : ""}`}>
                  <span>{f.label}</span>
                  {f.key === "ownerAddress" || f.key === "notes" ? (
                    <textarea className="input min-h-20" value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: e.target.value })} />
                  ) : (
                    <input
                      className="input"
                      type={f.type ?? "text"}
                      min={f.type === "number" ? 0 : undefined}
                      value={form[f.key]}
                      aria-invalid={fieldError?.key === f.key}
                      onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                    />
                  )}
                  {fieldError?.key === f.key && <span className="error">{fieldError.msg}</span>}
                </label>
              ))}
              {flat.status === "AVAILABLE" && form.ownerName.trim() && (
                <p className="text-sm text-booked sm:col-span-2">Saving an owner marks this flat as Booked.</p>
              )}
              <div className="flex justify-end gap-2 sm:col-span-2">
                <button type="button" className="btn" onClick={() => { setEditing(false); setForm(toForm(flat)); setFieldError(null); }}>Cancel</button>
                <button className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save owner details"}</button>
              </div>
            </form>
          ) : flat.ownerName || flat.ownerPhone ? (
            <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
              <div className="sm:col-span-2"><dt className="text-xs text-muted">Owner name</dt><dd className="text-xl font-bold">{flat.ownerName ?? "—"}</dd></div>
              <div><dt className="text-xs text-muted">Phone</dt><dd className="font-medium">{phoneLink(flat.ownerPhone)}</dd></div>
              <div><dt className="text-xs text-muted">Alternate phone</dt><dd className="font-medium">{phoneLink(flat.ownerAltPhone)}</dd></div>
              <div><dt className="text-xs text-muted">Email</dt><dd className="break-all font-medium">{flat.ownerEmail ? <a className="text-brand" href={`mailto:${flat.ownerEmail}`}>{flat.ownerEmail}</a> : "—"}</dd></div>
              <div><dt className="text-xs text-muted">Booking date</dt><dd className="font-medium">{dateText(flat.bookingDate)}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-muted">Address</dt><dd className="whitespace-pre-line font-medium">{flat.ownerAddress ?? "—"}</dd></div>
              {flat.notes && <div className="sm:col-span-2"><dt className="text-xs text-muted">Notes</dt><dd className="whitespace-pre-line">{flat.notes}</dd></div>}
            </dl>
          ) : (
            <p className="mt-3 text-sm text-muted">
              {flat.status === "AVAILABLE" ? "This flat is available and has no owner yet." : "No owner details added yet."}
            </p>
          )}
        </section>
      ) : (
        <section className="card p-5 text-sm text-muted">Your role cannot see owner details.</section>
      )}

      {canSeeOwner && (
        <section className="card grid gap-4 p-5 sm:grid-cols-3">
          <div><p className="text-xs text-muted">Price</p><p className="tabular text-lg font-bold">{money(flat.price)}</p></div>
          <div><p className="text-xs text-muted">Paid</p><p className="tabular text-lg font-bold">{money(flat.amountPaid)}</p></div>
          <div><p className="text-xs text-muted">Balance</p><p className={`tabular text-lg font-bold ${balance && balance > 0 ? "text-booked" : ""}`}>{money(balance)}</p></div>
        </section>
      )}

      <section className="card p-5">
        <h2 className="text-lg font-bold">Status history</h2>
        {history.length ? (
          <ol className="mt-3 space-y-2 text-sm">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center gap-2">
                <StatusChip status={h.from} /> → <StatusChip status={h.to} />
                <span className="text-muted">by {h.by} · {new Date(h.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-2 text-sm text-muted">No status changes yet.</p>
        )}
      </section>
    </div>
  );
}
