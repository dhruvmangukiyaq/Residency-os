import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import type { OwnerRow, ProjectDTO, Stats } from "@/types";

const projectInclude = {
  buildings: {
    orderBy: { sortOrder: "asc" },
    include: { flats: { orderBy: [{ floor: "asc" }, { unit: "asc" }] } },
  },
  sitePlan: { select: { pxWidth: true, pxHeight: true, updatedAt: true } },
} satisfies Prisma.ProjectInclude;

export const sitePlanUrl = (projectId: string, updatedAt: Date) =>
  `/api/projects/${projectId}/site-plan?v=${updatedAt.getTime()}`;

/** Load one project of this company with buildings and flats. Null when it is not theirs. */
export async function loadProject(id: string, companyId: string, opts: { withBuyers: boolean }): Promise<ProjectDTO | null> {
  const p = await db.project.findFirst({ where: { id, companyId }, include: projectInclude });
  if (!p) return null;
  return {
    id: p.id,
    name: p.name,
    location: p.location,
    planWidth: p.planWidth,
    sitePlan: p.sitePlan
      ? { url: sitePlanUrl(p.id, p.sitePlan.updatedAt), pxWidth: p.sitePlan.pxWidth, pxHeight: p.sitePlan.pxHeight }
      : null,
    buildings: p.buildings.map((b) => ({
      id: b.id,
      name: b.name,
      floors: b.floors,
      perFloor: b.perFloor,
      flatType: b.flatType,
      color: b.color,
      sortOrder: b.sortOrder,
      posX: b.posX,
      posZ: b.posZ,
      rotation: b.rotation,
      flats: b.flats.map((f) => ({
        id: f.id,
        floor: f.floor,
        unit: f.unit,
        number: f.number,
        type: f.type,
        status: f.status,
        ownerName: opts.withBuyers ? f.ownerName : null,
        ownerPhone: opts.withBuyers ? f.ownerPhone : null,
      })),
    })),
  };
}

export async function projectStats(projectId: string): Promise<Stats> {
  const rows = await db.flat.groupBy({
    by: ["status"],
    where: { building: { projectId } },
    _count: { _all: true },
  });
  const n = (s: string) => rows.find((r) => r.status === s)?._count._all ?? 0;
  const available = n("AVAILABLE"), booked = n("BOOKED"), sold = n("SOLD");
  return { available, booked, sold, total: available + booked + sold };
}

export type ProjectSummary = {
  id: string;
  name: string;
  location: string | null;
  updatedAt: Date;
  buildings: number;
  total: number;
  booked: number;
  sold: number;
};

export async function listProjects(companyId: string): Promise<ProjectSummary[]> {
  const [projects, counts] = await Promise.all([
    db.project.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        location: true,
        updatedAt: true,
        buildings: { select: { id: true } },
      },
    }),
    db.flat.groupBy({
      by: ["buildingId", "status"],
      where: { building: { project: { companyId } } },
      _count: { _all: true },
    }),
  ]);
  return projects.map((p) => {
    const ids = new Set(p.buildings.map((b) => b.id));
    const mine = counts.filter((c) => ids.has(c.buildingId));
    const sum = (s?: string) => mine.filter((c) => !s || c.status === s).reduce((a, c) => a + c._count._all, 0);
    return {
      id: p.id,
      name: p.name,
      location: p.location,
      updatedAt: p.updatedAt,
      buildings: p.buildings.length,
      total: sum(),
      booked: sum("BOOKED"),
      sold: sum("SOLD"),
    };
  });
}

const num = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));
const isoDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** Every flat of a project with full owner details (only for roles that may see owners). */
export async function listOwners(projectId: string): Promise<OwnerRow[]> {
  const flats = await db.flat.findMany({
    where: { building: { projectId } },
    include: { building: { select: { name: true, sortOrder: true } } },
    orderBy: [{ building: { sortOrder: "asc" } }, { floor: "asc" }, { unit: "asc" }],
  });
  return flats.map(toOwnerRow);
}

export function toOwnerRow(f: Prisma.FlatGetPayload<{ include: { building: { select: { name: true } } } }>): OwnerRow {
  return {
    id: f.id,
    number: f.number,
    building: f.building.name,
    floor: f.floor,
    type: f.type,
    status: f.status,
    ownerName: f.ownerName,
    ownerPhone: f.ownerPhone,
    ownerAltPhone: f.ownerAltPhone,
    ownerEmail: f.ownerEmail,
    ownerAddress: f.ownerAddress,
    bookingDate: isoDate(f.bookingDate),
    price: num(f.price),
    amountPaid: num(f.amountPaid),
    notes: f.notes,
  };
}
