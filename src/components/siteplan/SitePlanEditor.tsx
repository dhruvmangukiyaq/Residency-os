"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "@/lib/fetcher";
import type { ProjectDTO } from "@/types";
import { footprint } from "@/components/residency/layout";

type Pos = { posX: number | null; posZ: number | null; rotation: number };
const MAX_MB = 8;

const fromProject = (p: ProjectDTO) =>
  Object.fromEntries(p.buildings.map((b) => [b.id, { posX: b.posX, posZ: b.posZ, rotation: b.rotation }])) as Record<string, Pos>;

const normRot = (r: number) => {
  const x = ((r % 360) + 360) % 360;
  return x > 180 ? x - 360 : x;
};

export function SitePlanEditor({ project, canEdit }: { project: ProjectDTO; canEdit: boolean }) {
  const router = useRouter();
  const plan = project.sitePlan;
  const [planWidth, setPlanWidth] = useState(project.planWidth ?? 100);
  const [pos, setPos] = useState(() => fromProject(project));
  const [baseline, setBaseline] = useState(() => JSON.stringify({ w: project.planWidth ?? 100, p: fromProject(project) }));
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "upload" | "save" | "delete">(null);
  const [error, setError] = useState<string | null>(null);
  const [savedOnce, setSavedOnce] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxW, setBoxW] = useState(0);
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);

  const dirty = JSON.stringify({ w: planWidth, p: pos }) !== baseline;
  const depth = plan ? (planWidth * plan.pxHeight) / plan.pxWidth : 0;
  const scale = boxW && planWidth ? boxW / planWidth : 0; // px per metre

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, [plan?.url]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const buildings = useMemo(() => project.buildings.map((b) => ({ ...b, fp: footprint(b.perFloor) })), [project.buildings]);
  const placed = buildings.filter((b) => pos[b.id]?.posX != null && pos[b.id]?.posZ != null);
  const unplaced = buildings.filter((b) => !placed.includes(b));

  const clampX = (x: number) => Math.max(-planWidth / 2, Math.min(planWidth / 2, x));
  const clampZ = (z: number) => Math.max(-depth / 2, Math.min(depth / 2, z));
  const setOne = (id: string, patch: Partial<Pos>) => setPos((p) => ({ ...p, [id]: { ...p[id], ...patch } }));

  async function upload(file: File) {
    setError(null);
    if (file.size > MAX_MB * 1024 * 1024) return setError(`Image must be ${MAX_MB} MB or smaller`);
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return setError("Use a PNG, JPG or WebP image");
    setBusy("upload");
    try {
      const bmp = await createImageBitmap(file);
      const fd = new FormData();
      fd.set("file", file);
      fd.set("pxWidth", String(bmp.width));
      fd.set("pxHeight", String(bmp.height));
      bmp.close();
      const res = await fetch(`/api/projects/${project.id}/site-plan`, { method: "POST", body: fd });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Upload failed");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setError(null);
    setBusy("save");
    try {
      await api(`/api/projects/${project.id}/site-plan`, {
        method: "PATCH",
        body: { planWidth, buildings: Object.entries(pos).map(([id, p]) => ({ id, ...p })) },
      });
      setBaseline(JSON.stringify({ w: planWidth, p: pos }));
      setSavedOnce(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save");
    } finally {
      setBusy(null);
    }
  }

  async function removePlan() {
    if (!window.confirm("Remove the site plan? The 3D view goes back to the automatic layout.")) return;
    setBusy("delete");
    try {
      await api(`/api/projects/${project.id}/site-plan`, { method: "DELETE" });
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not remove");
    } finally {
      setBusy(null);
    }
  }

  function changeWidth(w: number) {
    if (!Number.isFinite(w) || w <= 0) return;
    // keep buildings on the same spot of the image
    const f = w / planWidth;
    setPos((p) =>
      Object.fromEntries(
        Object.entries(p).map(([id, v]) => [id, v.posX == null || v.posZ == null ? v : { ...v, posX: v.posX * f, posZ: v.posZ * f }]),
      ),
    );
    setPlanWidth(w);
  }

  function onKey(e: React.KeyboardEvent, id: string) {
    const p = pos[id];
    if (!canEdit || p.posX == null || p.posZ == null) return;
    const step = e.shiftKey ? 5 : 0.5;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[e.key]) {
      e.preventDefault();
      setOne(id, { posX: clampX(p.posX + moves[e.key][0]), posZ: clampZ(p.posZ + moves[e.key][1]) });
    } else if (e.key === "[" || e.key === "]") {
      e.preventDefault();
      setOne(id, { rotation: normRot(p.rotation + (e.key === "]" ? 5 : -5)) });
    }
  }

  const uploadInput = (
    <label className={`btn ${plan ? "" : "btn-primary"} cursor-pointer`}>
      {busy === "upload" ? "Uploading…" : plan ? "Replace image" : "Upload site plan image"}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        disabled={!canEdit || busy !== null}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) upload(f);
        }}
      />
    </label>
  );

  const head = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold">Site plan · {project.name}</h1>
        <p className="max-w-2xl text-sm text-muted">
          Upload your residency layout (PNG, JPG or WebP). Enter the real width of the plot, then drag each building onto its place.
          The 3D view uses this image as the ground and puts the buildings where you place them.
        </p>
      </div>
      {canEdit && <div className="flex gap-2">{uploadInput}{plan && <button className="btn btn-danger" onClick={removePlan} disabled={busy !== null}>Remove plan</button>}</div>}
    </div>
  );

  if (!plan) {
    return (
      <div className="space-y-6">
        {head}
        <div className="card grid place-items-center gap-3 p-12 text-center">
          <p className="text-muted">No site plan yet. The 3D view uses an automatic layout until you upload one.</p>
          {canEdit ? uploadInput : <p className="text-sm text-muted">Only owners and admins can upload a site plan.</p>}
          {error && <p className="error">{error}</p>}
        </div>
      </div>
    );
  }

  const sel = selected ? buildings.find((b) => b.id === selected) : undefined;
  const selPos = sel ? pos[sel.id] : undefined;

  return (
    <div className="space-y-4">
      {head}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="card overflow-hidden p-2">
          <div
            ref={boxRef}
            className="relative w-full touch-none select-none overflow-hidden rounded-lg bg-[#e9e4da]"
            style={{ height: scale ? depth * scale : undefined, aspectRatio: scale ? undefined : `${plan.pxWidth} / ${plan.pxHeight}` }}
            onPointerDown={(e) => e.target === e.currentTarget && setSelected(null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={plan.url} alt="Site plan" className="pointer-events-none absolute inset-0 h-full w-full" draggable={false} />
            {scale > 0 &&
              placed.map((b) => {
                const p = pos[b.id];
                const isSel = selected === b.id;
                return (
                  <div
                    key={b.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Building ${b.name}. Arrow keys move, [ and ] rotate.`}
                    onKeyDown={(e) => onKey(e, b.id)}
                    onFocus={() => setSelected(b.id)}
                    onPointerDown={(e) => {
                      setSelected(b.id);
                      if (!canEdit) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const r = boxRef.current!.getBoundingClientRect();
                      drag.current = {
                        id: b.id,
                        dx: e.clientX - r.left - (p.posX! + planWidth / 2) * scale,
                        dy: e.clientY - r.top - (p.posZ! + depth / 2) * scale,
                      };
                    }}
                    onPointerMove={(e) => {
                      const d = drag.current;
                      if (!d || d.id !== b.id) return;
                      const r = boxRef.current!.getBoundingClientRect();
                      setOne(b.id, {
                        posX: clampX((e.clientX - r.left - d.dx) / scale - planWidth / 2),
                        posZ: clampZ((e.clientY - r.top - d.dy) / scale - depth / 2),
                      });
                    }}
                    onPointerUp={() => (drag.current = null)}
                    className={`absolute grid place-items-center rounded-sm text-[11px] font-bold text-ink shadow outline-none ${canEdit ? "cursor-move" : ""} ${isSel ? "ring-2 ring-brand" : "ring-1 ring-black/30"}`}
                    style={{
                      left: (p.posX! + planWidth / 2) * scale,
                      top: (p.posZ! + depth / 2) * scale,
                      width: b.fp.w * scale,
                      height: b.fp.d * scale,
                      transform: `translate(-50%, -50%) rotate(${p.rotation}deg)`,
                      background: `${b.color}d9`,
                      borderBottom: "3px solid #b4532a",
                    }}
                    title={`Building ${b.name}`}
                  >
                    {b.name}
                  </div>
                );
              })}
          </div>
          <p className="px-1 pt-2 text-xs text-muted">
            Top of the image = back of the site. The orange edge marks each building&apos;s front. Arrow keys move the selected building (Shift = faster), [ and ] rotate it.
          </p>
        </div>

        <aside className="space-y-4">
          <section className="card space-y-3 p-4">
            <label className="field">
              <span>Plot width (metres)</span>
              <input
                type="number"
                className="input"
                min={10}
                max={5000}
                value={Math.round(planWidth * 10) / 10}
                disabled={!canEdit}
                onChange={(e) => changeWidth(e.target.valueAsNumber)}
              />
              <span className="text-xs font-normal text-muted">Depth from the image: {depth.toFixed(1)} m</span>
            </label>
          </section>

          {unplaced.length > 0 && (
            <section className="card p-4">
              <h2 className="text-sm font-bold">Not on the plan yet</h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {unplaced.map((b) => (
                  <button key={b.id} className="btn px-3 py-1" disabled={!canEdit} onClick={() => { setOne(b.id, { posX: 0, posZ: 0 }); setSelected(b.id); }}>
                    Place {b.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="card space-y-3 p-4">
            <h2 className="text-sm font-bold">{sel ? `Building ${sel.name}` : "Select a building"}</h2>
            {sel && selPos && selPos.posX != null ? (
              <>
                <p className="text-xs text-muted">
                  {sel.floors} floors · {sel.perFloor} flats per floor · footprint {sel.fp.w.toFixed(1)} × {sel.fp.d.toFixed(1)} m
                </p>
                <label className="field">
                  <span className="flex justify-between">Rotation <span className="tabular">{Math.round(selPos.rotation)}°</span></span>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    value={selPos.rotation}
                    disabled={!canEdit}
                    onChange={(e) => setOne(sel.id, { rotation: Number(e.target.value) })}
                    className="accent-[#b4532a]"
                  />
                </label>
                {canEdit && (
                  <div className="flex flex-wrap gap-2">
                    <button className="btn px-2 py-1" onClick={() => setOne(sel.id, { rotation: normRot(selPos.rotation - 90) })}>↺ 90°</button>
                    <button className="btn px-2 py-1" onClick={() => setOne(sel.id, { rotation: normRot(selPos.rotation + 90) })}>↻ 90°</button>
                    <button className="btn btn-danger px-2 py-1" onClick={() => { setOne(sel.id, { posX: null, posZ: null }); setSelected(null); }}>
                      Take off plan
                    </button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-muted">Click a building on the plan to rotate it or take it off.</p>
            )}
          </section>
        </aside>
      </div>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur">
        {error && <p className="error mr-auto">{error}</p>}
        {!error && dirty && <p className="mr-auto text-sm text-booked">Unsaved changes</p>}
        {!error && !dirty && savedOnce && <p className="mr-auto text-sm text-muted">Layout saved</p>}
        {canEdit && (
          <button className="btn btn-primary" onClick={save} disabled={!dirty || busy !== null}>
            {busy === "save" ? "Saving…" : "Save layout"}
          </button>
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
