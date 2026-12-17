import { describe, expect, it } from "vitest";
import { FH, POD, buildingDims, clampDelta, flatPosition, homeView, isFiniteVec, siteLayout } from "@/components/residency/layout";

describe("buildingDims", () => {
  it("uses one row for a single flat per floor", () => {
    expect(buildingDims(1)).toEqual({ cols: 1, rows: 1, w: 5, d: 6 });
  });
  it("uses two rows otherwise", () => {
    expect(buildingDims(4)).toEqual({ cols: 2, rows: 2, w: 10, d: 12 });
    expect(buildingDims(5)).toEqual({ cols: 3, rows: 2, w: 15, d: 12 });
  });
});

describe("siteLayout", () => {
  it("places 6 buildings on a 3x2 grid centred on x", () => {
    const l = siteLayout(Array.from({ length: 6 }, () => ({ floors: 10, perFloor: 4 })));
    expect(l.cols).toBe(3);
    expect(l.rows).toBe(2);
    expect(l.positions[0].x).toBe(-l.cw);
    expect(l.positions[1].x).toBe(0);
    expect(l.positions[2].x).toBe(l.cw);
    expect(l.positions[3].z - l.positions[0].z).toBe(l.cd);
    expect(l.PW).toBe(l.W + 24);
    expect(l.PD).toBe(l.D + l.front + 20);
  });
  it("handles a single building", () => {
    const l = siteLayout([{ floors: 3, perFloor: 1 }]);
    expect(l.positions).toEqual([{ x: 0, z: -l.front / 2, rot: 0 }]);
    expect(l.maxFloors).toBe(3);
  });
});

describe("flatPosition", () => {
  it("puts floor 1 just above the podium", () => {
    const [, y] = flatPosition(4, 1, 0);
    expect(y).toBeCloseTo(POD + FH / 2);
  });
  it("lays 4 flats out on a 2x2 grid", () => {
    const pts = [0, 1, 2, 3].map((u) => flatPosition(4, 1, u));
    expect(pts.map(([x, , z]) => [x, z])).toEqual([[-2.5, -3], [2.5, -3], [-2.5, 3], [2.5, 3]]);
  });
});

describe("camera helpers", () => {
  it("home view is finite", () => {
    const h = homeView(siteLayout([{ floors: 40, perFloor: 8 }]));
    expect([...h.pos, ...h.target].every(Number.isFinite)).toBe(true);
  });
  it("clampDelta pulls the target back inside", () => {
    expect(clampDelta({ x: 120, y: -5, z: -3 }, { x: 100, y: 50, z: 100 })).toEqual({ dx: -20, dy: 5, dz: 0 });
  });
  it("detects NaN vectors", () => {
    expect(isFiniteVec({ x: NaN, y: 0, z: 0 })).toBe(false);
    expect(isFiniteVec({ x: 1, y: 2, z: 3 })).toBe(true);
  });
});

describe("siteLayout with a site plan", () => {
  const bs = [
    { floors: 10, perFloor: 4, posX: 12, posZ: -8, rotation: 30 },
    { floors: 5, perFloor: 2, posX: null, posZ: null, rotation: 0 },
  ];
  it("uses the plan size and saved positions", () => {
    const l = siteLayout(bs, { width: 150, depth: 90 });
    expect(l.mode).toBe("plan");
    expect([l.PW, l.PD]).toEqual([150, 90]);
    expect(l.positions[0]).toEqual({ x: 12, z: -8, rot: 30 });
  });
  it("falls back to the grid for unplaced buildings", () => {
    const l = siteLayout(bs, { width: 150, depth: 90 });
    expect(l.positions[1]).toEqual(siteLayout(bs).positions[1]);
  });
  it("ignores saved positions without a plan", () => {
    expect(siteLayout(bs).positions[0].rot).toBe(0);
  });
});
