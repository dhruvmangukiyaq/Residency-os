"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/fetcher";
import { CompanyCard, type CompanyFields } from "./CompanyCard";

const FIELDS: { key: keyof CompanyFields; label: string; type?: string; required?: boolean; wide?: boolean; placeholder?: string }[] = [
  { key: "name", label: "Company name", required: true, wide: true, placeholder: "Shivam Developers" },
  { key: "owner", label: "Owner / director" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "email", label: "Email", type: "email" },
  { key: "year", label: "Established year", type: "number" },
  { key: "reraNo", label: "RERA no." },
  { key: "gstNo", label: "GST no." },
  { key: "address", label: "Address", wide: true },
  { key: "logoUrl", label: "Logo URL (optional, https://…)", wide: true },
];

export function CompanyForm({ initial, canEdit, isNew }: { initial: CompanyFields; canEdit: boolean; isNew: boolean }) {
  const router = useRouter();
  const [c, setC] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof CompanyFields | "form", string>>>({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!c.name.trim()) return setErrors({ name: "Company name is required" });
    setBusy(true);
    setErrors({});
    try {
      await api("/api/company", {
        method: "PUT",
        body: { ...c, year: c.year ? Number(c.year) : null },
      });
      setSaved(true);
      router.push("/projects");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        const field = (err.body.path as string[] | undefined)?.[0] as keyof CompanyFields | undefined;
        setErrors(field && field in c ? { [field]: err.message } : { form: err.message });
      } else setErrors({ form: "Could not save. Try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <form onSubmit={save} noValidate className="card grid gap-4 p-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <h1 className="text-xl font-bold">{isNew ? "Tell us about your company" : "Company details"}</h1>
          <p className="text-sm text-muted">Shown on your residency boards and reports.</p>
        </div>
        {FIELDS.map((f) => (
          <label key={f.key} className={`field ${f.wide ? "sm:col-span-2" : ""}`}>
            <span>
              {f.label}
              {f.required && <span className="text-sold"> *</span>}
            </span>
            {f.key === "address" ? (
              <textarea
                className="input min-h-20"
                value={c[f.key]}
                disabled={!canEdit}
                onChange={(e) => setC({ ...c, [f.key]: e.target.value })}
              />
            ) : (
              <input
                className="input"
                type={f.type ?? "text"}
                value={c[f.key]}
                placeholder={f.placeholder}
                disabled={!canEdit}
                aria-invalid={!!errors[f.key]}
                onChange={(e) => setC({ ...c, [f.key]: e.target.value })}
              />
            )}
            {errors[f.key] && <span className="error">{errors[f.key]}</span>}
          </label>
        ))}
        {errors.form && <p className="error sm:col-span-2">{errors.form}</p>}
        <div className="flex justify-end sm:col-span-2">
          {canEdit ? (
            <button className="btn btn-primary" disabled={busy}>
              {busy ? "Saving…" : saved ? "Saved" : "Save and add buildings →"}
            </button>
          ) : (
            <p className="text-sm text-muted">Only the owner can edit company details.</p>
          )}
        </div>
      </form>
      <div className="lg:sticky lg:top-24 lg:self-start">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Preview</p>
        <CompanyCard c={c} />
      </div>
    </div>
  );
}
