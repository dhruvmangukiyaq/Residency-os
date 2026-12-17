import type { PrismaClient } from "@prisma/client";
import { outOfRange, syncFlats } from "./flats";
import type { BuildingInputT } from "./validators";

export type LostFlat = { number: string; status: "BOOKED" | "SOLD" };

export class BuildingSaveConflict extends Error {
  constructor(public lost: LostFlat[]) {
    super("Saving would delete booked or sold flats");
  }
}

export class UnknownBuilding extends Error {}

/**
 * Replace a project's building table with `input` in one transaction.
 * Throws BuildingSaveConflict (and changes nothing) when booked/sold flats
 * would be deleted and `confirm` is not set.
 */
export async function saveBuildings(db: PrismaClient, projectId: string, input: BuildingInputT[], confirm = false) {
  return db.$transaction(
    async (tx) => {
      const existing = await tx.building.findMany({ where: { projectId } });
      const byId = new Map(existing.map((b) => [b.id, b]));
      for (const b of input) if (b.id && !byId.has(b.id)) throw new UnknownBuilding(`Unknown building ${b.id}`);

      const keepIds = new Set(input.filter((b) => b.id).map((b) => b.id!));
      const removed = existing.filter((b) => !keepIds.has(b.id));

      // 1. Booked / sold flats that this save would delete
      const lostWhere = [
        ...removed.map((b) => ({ buildingId: b.id })),
        ...input.filter((b) => b.id).map((b) => outOfRange(b.id!, b.floors, b.perFloor)),
      ];
      if (lostWhere.length) {
        const lost = await tx.flat.findMany({
          where: { status: { in: ["BOOKED", "SOLD"] }, OR: lostWhere },
          select: { number: true, status: true },
          orderBy: { number: "asc" },
        });
        if (lost.length && !confirm) throw new BuildingSaveConflict(lost as LostFlat[]);
      }

      // 2. Delete removed buildings (flats cascade)
      if (removed.length) await tx.building.deleteMany({ where: { id: { in: removed.map((b) => b.id) } } });

      // 3. Park kept buildings on temporary names so renames like A↔B cannot collide
      for (const b of input) if (b.id) await tx.building.update({ where: { id: b.id }, data: { name: `~${b.id}` } });

      // 4. Apply the table
      const saved = [];
      for (const [i, b] of input.entries()) {
        const data = { name: b.name, floors: b.floors, perFloor: b.perFloor, flatType: b.flatType, color: b.color.toLowerCase(), sortOrder: i };
        const row = b.id
          ? await tx.building.update({ where: { id: b.id }, data })
          : await tx.building.create({ data: { ...data, projectId } });
        const prev = b.id ? byId.get(b.id) : undefined;
        await syncFlats(tx, row, { typeChanged: !!prev && prev.flatType !== row.flatType });
        saved.push(row);
      }
      await tx.project.update({ where: { id: projectId }, data: { updatedAt: new Date() } });
      return saved;
    },
    { timeout: 30_000 },
  );
}
