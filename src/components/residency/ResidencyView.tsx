"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState } from "react";
import { FLAT_STATUSES, STATUS_COLOR, STATUS_LABEL } from "@/lib/constants";
import type { FlatDTO, ProjectDTO, Viewer } from "@/types";
import type { CameraRequest } from "./CameraRig";
import type { ColorMode, HoverInfo } from "./Flats";
import { focusView, siteLayout } from "./layout";
import { SalesPanel } from "./SalesPanel";

const ResidencyScene = dynamic(() => import("./ResidencyScene"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading 3D view…</div>,
});

export function ResidencyView({ project, viewer }: { project: ProjectDTO; viewer: Viewer & { canSeeBuyers: boolean } }) {
  const router = useRouter();
  const [mode, setMode] = useState<ColorMode>("status");
  const [rotate, setRotate] = useState(false);
  const [request, setRequest] = useState<CameraRequest | null>(null);
  const [focused, setFocused] = useState<string | null>(null);

  const plan = project.sitePlan && project.planWidth
    ? { width: project.planWidth, depth: (project.planWidth * project.sitePlan.pxHeight) / project.sitePlan.pxWidth }
    : null;
  const layout = useMemo(() => siteLayout(project.buildings, plan), [project.buildings, plan?.width, plan?.depth]); // eslint-disable-line react-hooks/exhaustive-deps
  const [floorLimit, setFloorLimit] = useState(layout.maxFloors);

  const flatHref = (f: FlatDTO) => `/projects/${project.id}/flats/${f.id}`;

  // hover tooltip is updated directly in the DOM so mouse moves do not re-render the scene
  const wrapRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const onHover = useCallback(
    (h: HoverInfo) => {
      const tip = tipRef.current, wrap = wrapRef.current;
      if (!tip || !wrap) return;
      if (!h) {
        tip.style.opacity = "0";
        wrap.style.cursor = "";
        return;
      }
      const r = wrap.getBoundingClientRect();
      const owner = viewer.canSeeBuyers ? h.flat.ownerName ?? (h.flat.status === "AVAILABLE" ? "" : "Owner not added") : "";
      tip.replaceChildren();
      const top = document.createElement("div");
      top.className = "flex items-center gap-1.5";
      const dot = document.createElement("span");
      dot.className = "inline-block size-2 rounded-full";
      dot.style.background = STATUS_COLOR[h.flat.status];
      const num = document.createElement("b");
      num.textContent = `${h.flat.number} · ${STATUS_LABEL[h.flat.status]}`;
      top.append(dot, num);
      tip.append(top);
      if (owner) {
        const o = document.createElement("div");
        o.className = "mt-0.5 font-normal";
        o.textContent = owner; // textContent: owner names are user input, never HTML
        tip.append(o);
      }
      const x = Math.min(h.clientX - r.left + 14, r.width - 200);
      tip.style.transform = `translate(${x}px, ${h.clientY - r.top + 14}px)`;
      tip.style.opacity = "1";
      wrap.style.cursor = "pointer";
      router.prefetch(flatHref(h.flat));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewer.canSeeBuyers],
  );

  const onSelect = useCallback((f: FlatDTO) => router.push(flatHref(f)), [router]); // eslint-disable-line react-hooks/exhaustive-deps

  const goHome = () => {
    setFocused(null);
    setRequest({ cmd: { kind: "home" }, nonce: Date.now() });
  };
  const focusBuilding = (i: number) => {
    const b = project.buildings[i], p = layout.positions[i];
    setFocused(b.id);
    setRotate(false);
    setRequest({ cmd: { kind: "focus", ...focusView(p.x, p.z, b.floors) }, nonce: Date.now() });
  };

  if (!project.buildings.length) {
    return (
      <div className="card p-10 text-center">
        <p className="text-muted">This residency has no buildings yet.</p>
        {viewer.canEditBuildings && (
          <Link className="btn btn-primary mt-4" href={`/projects/${project.id}/buildings`}>Add buildings</Link>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold">{project.name}</h1>
            {project.location && <p className="text-sm text-muted">{project.location}</p>}
          </div>
          {viewer.canEditBuildings && (
            <div className="flex gap-4 text-sm font-semibold text-brand">
              <Link href={`/projects/${project.id}/site-plan`}>{project.sitePlan ? "Edit site plan" : "Upload site plan"}</Link>
              <Link href={`/projects/${project.id}/buildings`}>Edit buildings</Link>
            </div>
          )}
        </div>
        <div
          ref={wrapRef}
          className="relative h-[60vh] min-h-[360px] overflow-hidden rounded-2xl border border-line bg-[#cfe3ef] lg:h-[calc(100vh-11rem)]"
          onPointerDown={() => setRotate(false)}
        >
          <ResidencyScene
            project={project}
            layout={layout}
            mode={mode}
            floorLimit={floorLimit}
            rotate={rotate}
            request={request}
            onSelect={onSelect}
            onHover={onHover}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap gap-2 p-3">
            <div className="pointer-events-auto flex rounded-lg border border-line bg-white/95 p-0.5 text-sm shadow-sm" role="group" aria-label="Colour mode">
              {(["colors", "status"] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1.5 font-semibold ${mode === m ? "bg-ink text-white" : "text-muted"}`}
                >
                  {m === "colors" ? "Building colours" : "Sales status"}
                </button>
              ))}
            </div>
            <button
              className="btn pointer-events-auto bg-white/95 shadow-sm"
              aria-pressed={rotate}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setRotate((r) => !r)}
            >
              {rotate ? "Stop rotating" : "Rotate"}
            </button>
            <button className="btn pointer-events-auto bg-white/95 shadow-sm" onPointerDown={(e) => e.stopPropagation()} onClick={goHome}>
              Reset view
            </button>
          </div>
          {mode === "status" && (
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex gap-3 rounded-lg bg-white/90 px-3 py-1.5 text-xs shadow-sm">
              {FLAT_STATUSES.map((s) => (
                <span key={s} className="flex items-center gap-1">
                  <span className="size-2.5 rounded-full" style={{ background: STATUS_COLOR[s] }} />
                  {STATUS_LABEL[s]}
                </span>
              ))}
            </div>
          )}
          <div
            ref={tipRef}
            className="pointer-events-none absolute left-0 top-0 z-30 max-w-[220px] rounded-md bg-ink px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow transition-opacity"
            role="tooltip"
          />
        </div>
      </div>

      <aside className="space-y-4">
        <SalesPanel project={project} />
        <section className="card p-4">
          <h2 className="text-sm font-bold">Flat owners</h2>
          <p className="mt-1 text-sm text-muted">
            {viewer.canSeeBuyers
              ? "Hover a flat to see its owner. Click it to open the owner's full details."
              : "Click a flat to open its details."}
          </p>
          {viewer.canSeeBuyers && (
            <Link href={`/projects/${project.id}/owners`} className="btn mt-3 w-full">All owners →</Link>
          )}
        </section>
        <section className="card p-4">
          <h2 className="text-sm font-bold">Focus building</h2>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className={`btn px-3 py-1 ${focused === null ? "border-ink" : ""}`} onClick={goHome}>Whole site</button>
            {project.buildings.map((b, i) => (
              <button key={b.id} className={`btn px-3 py-1 ${focused === b.id ? "border-ink" : ""}`} onClick={() => focusBuilding(i)}>
                {b.name}
              </button>
            ))}
          </div>
        </section>
        <section className="card p-4">
          <label className="block">
            <span className="flex justify-between text-sm font-bold">
              Show floors up to <span className="tabular">{floorLimit}</span>
            </span>
            <input
              type="range"
              min={1}
              max={layout.maxFloors}
              value={Math.min(floorLimit, layout.maxFloors)}
              onChange={(e) => setFloorLimit(Number(e.target.value))}
              className="mt-2 w-full accent-[#b4532a]"
            />
          </label>
        </section>
      </aside>
    </div>
  );
}
