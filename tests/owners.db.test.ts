/** Owner updates and CSV import against a real Postgres (DATABASE_URL_TEST). */
import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { saveBuildings } from "@/lib/buildings";
import { applyFlatUpdate, importOwners } from "@/lib/owners";

const url = process.env.DATABASE_URL_TEST;
const d = url ? describe : describe.skip;

d("owners", () => {
  let db: PrismaClient;
  let projectId: string, userId: string;

  beforeAll(() => {
    execSync("npx prisma migrate deploy", { env: { ...process.env, DATABASE_URL: url }, stdio: "ignore" });
    db = new PrismaClient({ datasourceUrl: url });
  });
  afterAll(async () => db?.$disconnect());
  beforeEach(async () => {
    await db.company.deleteMany();
    await db.user.deleteMany({ where: { email: "t@example.test" } });
    const c = await db.company.create({ data: { name: "Test Co" } });
    userId = (await db.user.create({ data: { email: "t@example.test", passwordHash: "x", companyId: c.id } })).id;
    projectId = (await db.project.create({ data: { name: "P", companyId: c.id } })).id;
    await saveBuildings(db, projectId, [{ name: "A", floors: 2, perFloor: 2, flatType: "BHK2", color: "#efe9df" }]);
  });

  const flat = (n: string) => db.flat.findFirstOrThrow({ where: { number: n, building: { projectId } } });

  it("adding an owner to an available flat books it and logs it", async () => {
    const f = await flat("A-101");
    await db.$transaction((tx) => applyFlatUpdate(tx, f, { ownerName: "Ramesh" }, userId));
    const g = await flat("A-101");
    expect([g.status, g.ownerName]).toEqual(["BOOKED", "Ramesh"]);
    expect(await db.flatStatusLog.count({ where: { flatId: f.id } })).toBe(1);
  });

  it("marking available clears owner details", async () => {
    const f = await flat("A-101");
    await db.$transaction((tx) => applyFlatUpdate(tx, f, { status: "SOLD", ownerName: "R", ownerPhone: "1", amountPaid: 5 }, userId));
    await db.$transaction(async (tx) => applyFlatUpdate(tx, await tx.flat.findUniqueOrThrow({ where: { id: f.id } }), { status: "AVAILABLE" }, userId));
    const g = await flat("A-101");
    expect([g.status, g.ownerName, g.ownerPhone, g.amountPaid]).toEqual(["AVAILABLE", null, null, null]);
  });

  it("imports CSV, leaves empty cells unchanged and reports bad rows", async () => {
    const f = await flat("A-102");
    await db.flat.update({ where: { id: f.id }, data: { status: "SOLD", ownerPhone: "111" } });
    const csv = [
      "Flat,Status,Owner Name,Owner Phone,Email,Booking Date,Price,Amount Paid",
      "a-101,sold,Ramesh Patel,98250 11111,r@example.test,05/01/2026,\"₹45,00,000\",500000",
      "A-102,,Sita Shah,,,,,",
      "A-999,sold,Nobody,,,,,",
      "A-201,sold,Bad Mail,,not-an-email,,,",
    ].join("\n");
    const r = await importOwners(db, projectId, csv, userId);
    expect(r.updated).toBe(2);
    expect(r.errors.map((e) => e.line)).toEqual([4, 5]);
    const a = await flat("A-101");
    expect([a.status, a.ownerName, a.bookingDate?.toISOString().slice(0, 10), Number(a.price)]).toEqual(["SOLD", "Ramesh Patel", "2026-01-05", 4500000]);
    const b = await flat("A-102");
    expect([b.status, b.ownerName, b.ownerPhone]).toEqual(["SOLD", "Sita Shah", "111"]);
  });
});
