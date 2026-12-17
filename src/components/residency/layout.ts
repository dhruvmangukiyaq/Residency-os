/** Pure layout maths for the 3D residency. No three.js imports, easy to unit-test. */

export const FW = 5, FD = 6, FH = 3.2, POD = 0.6; // flat width, depth, height; podium height

export type Vec3 = readonly [number, number, number];

export function buildingDims(perFloor: number) {
  const rows = perFloor > 1 ? 2 : 1;
  const cols = Math.ceil(perFloor / rows);
  return { cols, rows, w: cols * FW, d: rows * FD };
}

/** Footprint of a building on the ground, including its podium. */
export function footprint(perFloor: number) {
  const { w, d } = buildingDims(perFloor);
  return { w: w + 1.4, d: d + 1.4 };
}

type LayoutBuilding = { floors: number; perFloor: number; posX?: number | null; posZ?: number | null; rotation?: number };

/**
 * Where everything goes.
 * - "auto": buildings on a grid with an amenity zone in front (no site plan).
 * - "plan": plot = the uploaded site plan (width in metres, depth from the image's aspect ratio);
 *   buildings at their saved positions, unplaced ones fall back to the grid.
 */
export function siteLayout(buildings: LayoutBuilding[], plan?: { width: number; depth: number } | null) {
  const n = buildings.length;
  const cols = Math.max(1, Math.ceil(Math.sqrt(n)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const dims = buildings.map((b) => buildingDims(b.perFloor));
  const cw = Math.max(...dims.map((d) => d.w), 12) + 18; // grid cell width
  const cd = Math.max(...dims.map((d) => d.d), 12) + 22; // grid cell depth
  const front = 46; // amenity zone in front
  const W = cols * cw, D = rows * cd;
  const PW = W + 24, PD = D + front + 20; // plot size
  const grid = buildings.map((_, i) => {
    const col = i % cols, row = Math.floor(i / cols);
    return { x: (col - (cols - 1) / 2) * cw, z: (row - (rows - 1) / 2) * cd - front / 2, rot: 0 };
  });
  const maxFloors = Math.max(1, ...buildings.map((b) => b.floors));
  const base = { cols, rows, cw, cd, front, W, D, PW, PD, dims, maxFloors };

  if (!plan) return { ...base, mode: "auto" as "auto" | "plan", positions: grid };
  return {
    ...base,
    mode: "plan" as "auto" | "plan",
    PW: plan.width,
    PD: plan.depth,
    positions: buildings.map((b, i) =>
      b.posX != null && b.posZ != null ? { x: b.posX, z: b.posZ, rot: b.rotation ?? 0 } : grid[i],
    ),
  };
}
export type SiteLayout = ReturnType<typeof siteLayout>;

/** Position of one flat inside its building, relative to the building centre. */
export function flatPosition(perFloor: number, floor: number, unit: number): Vec3 {
  const { cols, rows } = buildingDims(perFloor);
  const ci = unit % cols, ri = Math.floor(unit / cols);
  return [(ci - (cols - 1) / 2) * FW, POD + (floor - 0.5) * FH, (ri - (rows - 1) / 2) * FD];
}

export const buildingHeight = (floors: number) => POD + floors * FH;

/** Camera "home" view of the whole site. */
export function homeView(l: SiteLayout, aspect = 1.5): { pos: Vec3; target: Vec3 } {
  // narrow (portrait) screens need to stand further back to fit the plot
  const narrow = aspect < 1.2 ? Math.min(2, 1.2 / aspect) : 1;
  const dist = Math.max(l.PW, l.PD, l.maxFloors * FH * 1.6) * 1.15 * narrow;
  return { pos: [dist * 0.75, dist * 0.62, dist * 0.95], target: [0, l.maxFloors * FH * 0.25, 0] };
}

/** Camera view focused on one building. */
export function focusView(x: number, z: number, floors: number): { pos: Vec3; target: Vec3 } {
  const h = buildingHeight(floors);
  const d = Math.max(h * 1.3, 30);
  return { pos: [x + d * 0.6, Math.max(h * 0.75, 12), z + d * 0.9], target: [x, h * 0.45, z] };
}

/** Pan limits: the orbit target must stay inside these. */
export const panBounds = (l: SiteLayout) => ({ x: l.PW / 2 + 10, z: l.PD / 2 + 10, y: l.maxFloors * FH });

/** Move a target back inside bounds; returns the correction to apply to target and camera. */
export function clampDelta(t: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) {
  const c = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return { dx: c(t.x, -b.x, b.x) - t.x, dy: c(t.y, 0, b.y) - t.y, dz: c(t.z, -b.z, b.z) - t.z };
}

/** ease-out cubic */
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export const isFiniteVec = (v: { x: number; y: number; z: number }) =>
  Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
