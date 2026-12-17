/**
 * Integration tests against a real Postgres (DATABASE_URL_TEST).
 * Skipped when DATABASE_URL_TEST is not set.
 */
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { BuildingSaveConflict, saveBuildings } from "@/lib/buildings";

const url = process.env.DATABASE_URL_TEST;
const d = url ? describe : describe.skip;

d("saveBuildings / syncFlats", () => {
  let db: PrismaClient;
  let projectId: string;
  const row = (name: string, floors: number, perFloor = 4, id?: string) => ({ id, name, floors, perFloor, flatType: "BHK2" as const, color: "#efe9df" });

  beforeAll(() => {
    execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" });
    db = new PrismaClient({ datasourceUrl: url });
  });
  afterAll(async () => db?.$disconnect());
  beforeEach(async () => {
    await db.company.deleteMany();
    const c = await db.company.create({ data: { name: "Test Co" } });
    projectId = (await db.project.create({ data: { name: "P", companyId: c.id } })).id;
  });

  const flats = (buildingId: string) => db.flat.findMany({ where: { buildingId }, orderBy: [{ floor: "asc" }, { unit: "asc" }] });

  it("creates floors × perFloor flats with numbers", async () => {
    const [a] = await saveBuildings(db, projectId, [row("A", 3, 2)]);
    const f = await flats(a.id);
    expect(f.map((x) => x.number)).toEqual(["A-101", "A-102", "A-201", "A-202", "A-301", "A-302"]);
  });

  it("14 → 12 floors deletes two floors and keeps other statuses", async () => {
    const [a] = await saveBuildings(db, projectId, [row("A", 14)]);
    await db.flat.updateMany({ where: { buildingId: a.id, number: "A-502" }, data: { status: "SOLD" } });
    await saveBuildings(db, projectId, [row("A", 12, 4, a.id)]);
    const f = await flats(a.id);
    expect(f).toHaveLength(48);
    expect(f.find((x) => x.number === "A-502")?.status).toBe("SOLD");
  });

  it("refuses to delete sold flats unless confirmed", async () => {
    const [a] = await saveBuildings(db, projectId, [row("A", 14)]);
    await db.flat.updateMany({ where: { buildingId: a.id, number: "A-1301" }, data: { status: "SOLD" } });
    await expect(saveBuildings(db, projectId, [row("A", 12, 4, a.id)])).rejects.toBeInstanceOf(BuildingSaveConflict);
    expect(await flats(a.id)).toHaveLength(56); // nothing changed
    await saveBuildings(db, projectId, [row("A", 12, 4, a.id)], true);
    expect(await flats(a.id)).toHaveLength(48);
  });

  it("renaming keeps statuses and renumbers, even when swapping names", async () => {
    const [a, b] = await saveBuildings(db, projectId, [row("A", 2), row("B", 2)]);
    await db.flat.updateMany({ where: { buildingId: a.id, floor: 1, unit: 0 }, data: { status: "BOOKED" } });
    await saveBuildings(db, projectId, [row("B", 2, 4, a.id), row("A", 2, 4, b.id)]);
    const f = await flats(a.id);
    expect(f[0].number).toBe("B-101");
    expect(f[0].status).toBe("BOOKED");
  });

  it("removing a building deletes its flats", async () => {
    const [a, b] = await saveBuildings(db, projectId, [row("A", 2), row("B", 2)]);
    await saveBuildings(db, projectId, [row("A", 2, 4, a.id)]);
    expect(await flats(b.id)).toHaveLength(0);
  });
});
