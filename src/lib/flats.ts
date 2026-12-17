import type { Building, Prisma } from "@prisma/client";

export const flatNumber = (building: string, floor: number, unit: number) =>
  `${building}-${floor}${String(unit + 1).padStart(2, "0")}`;

/** Flats a building of this size should have. */
export function expectedFlats(b: Pick<Building, "floors" | "perFloor">) {
  const out: { floor: number; unit: number }[] = [];
  for (let f = 1; f <= b.floors; f++) for (let u = 0; u < b.perFloor; u++) out.push({ floor: f, unit: u });
  return out;
}

/** Where-clause for flats that fall outside a building's new size. */
export const outOfRange = (buildingId: string, floors: number, perFloor: number): Prisma.FlatWhereInput => ({
  buildingId,
  OR: [{ floor: { gt: floors } }, { unit: { gte: perFloor } }],
});

/**
 * Bring a building's flat rows in line with its floors / perFloor / name / type.
 * Existing flats keep their status. Call inside a transaction.
 */
export async function syncFlats(
  tx: Prisma.TransactionClient,
  b: Pick<Building, "id" | "name" | "floors" | "perFloor" | "flatType">,
  opts: { typeChanged?: boolean } = {},
) {
  await tx.flat.deleteMany({ where: outOfRange(b.id, b.floors, b.perFloor) });

  await tx.flat.createMany({
    data: expectedFlats(b).map(({ floor, unit }) => ({
      buildingId: b.id,
      floor,
      unit,
      number: flatNumber(b.name, floor, unit),
      type: b.flatType,
    })),
    skipDuplicates: true,
  });

  await tx.$executeRaw`UPDATE "Flat" SET number = ${b.name} || '-' || floor::text || LPAD((unit + 1)::text, 2, '0') WHERE "buildingId" = ${b.id}`;

  if (opts.typeChanged) {
    await tx.flat.updateMany({ where: { buildingId: b.id }, data: { type: b.flatType } });
  }
}
