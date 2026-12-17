/**
 * Sample data: one company with an owner, an admin, a sales user and a viewer,
 * and "Shivam Residency" with six buildings.
 * Logins (local development only): owner@example.test / sales@example.test / viewer@example.test / admin@example.test,
 * password "nirman-demo-123".
 */
import { PrismaClient, type FlatStatus } from "@prisma/client";
import bcrypt from "bcryptjs";
import { saveBuildings } from "../src/lib/buildings";

const db = new PrismaClient();
const PASSWORD = "nirman-demo-123";

async function main() {
  const existing = await db.user.findUnique({ where: { email: "owner@example.test" } });
  if (existing?.companyId) {
    console.log("Seed already applied (owner@example.test exists).");
    return;
  }
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const company = await db.company.create({
    data: {
      name: "Shivam Developers",
      owner: "Shivam Patel",
      phone: "+91 98250 00000",
      email: "info@example.test",
      address: "Ring Road, Surat, Gujarat",
      reraNo: "PR/GJ/SURAT/DEMO/0001",
      gstNo: "24AAAAA0000A1Z5",
      year: 2008,
    },
  });
  for (const [email, name, role] of [
    ["owner@example.test", "Shivam Patel", "OWNER"],
    ["admin@example.test", "Site Admin", "ADMIN"],
    ["sales@example.test", "Sales Desk", "SALES"],
    ["viewer@example.test", "Investor View", "VIEWER"],
  ] as const) {
    await db.user.upsert({
      where: { email },
      update: { companyId: company.id, role },
      create: { email, name, role, passwordHash, companyId: company.id },
    });
  }

  const project = await db.project.create({
    data: { companyId: company.id, name: "Shivam Residency", location: "Vesu, Surat" },
  });
  await saveBuildings(db, project.id, [
    { name: "A", floors: 14, perFloor: 4, flatType: "BHK2", color: "#efe9df" },
    { name: "B", floors: 14, perFloor: 4, flatType: "BHK2", color: "#e3d5c3" },
    { name: "C", floors: 18, perFloor: 4, flatType: "BHK3", color: "#d9e4ec" },
    { name: "D", floors: 18, perFloor: 4, flatType: "BHK3", color: "#e8dcd9" },
    { name: "E", floors: 22, perFloor: 2, flatType: "BHK4", color: "#dfe8d8" },
    { name: "F", floors: 3, perFloor: 6, flatType: "SHOP", color: "#ece3c8" },
  ]);

  // mark a share of flats booked / sold (deterministic)
  const flats = await db.flat.findMany({ where: { building: { projectId: project.id } }, orderBy: { number: "asc" } });
  const owner = await db.user.findUniqueOrThrow({ where: { email: "owner@example.test" } });
  for (const [i, f] of flats.entries()) {
    const r = (i * 7919) % 100;
    const status: FlatStatus | null = r < 28 ? "SOLD" : r < 42 ? "BOOKED" : null;
    if (!status) continue;
    await db.flat.update({
      where: { id: f.id },
      data: { status, ownerName: `Owner ${f.number}`, ownerPhone: `+91 90000 ${String(10000 + i).slice(-5)}`, price: 4_500_000 + f.floor * 50_000, amountPaid: status === "SOLD" ? 4_500_000 : 500_000 },
    });
    await db.flatStatusLog.create({ data: { flatId: f.id, from: "AVAILABLE", to: status, userId: owner.id } });
  }
  console.log(`Seeded ${flats.length} flats. Log in as owner@example.test / ${PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
