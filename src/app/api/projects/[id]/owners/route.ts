import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, requireCompanyUser, route } from "@/lib/api";
import { listOwners } from "@/lib/projects";
import { importOwners, IMPORT_COLUMNS } from "@/lib/owners";
import { toCsv } from "@/lib/csv";

type Ctx = { params: Promise<{ id: string }> };

async function ownProject(id: string, companyId: string) {
  const p = await db.project.findFirst({ where: { id, companyId }, select: { id: true, name: true } });
  if (!p) throw new HttpError(404, "Not found");
  return p;
}

/** Owner list as JSON, or as a CSV file with ?format=csv (same columns the import reads). */
export const GET = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("viewBuyers");
  const project = await ownProject(id, user.companyId);
  const rows = await listOwners(id);
  if (new URL(req.url).searchParams.get("format") !== "csv") return NextResponse.json(rows);

  const cols = Object.keys(IMPORT_COLUMNS) as (keyof typeof IMPORT_COLUMNS)[];
  const csv = toCsv([
    cols,
    ...rows.map((r) => cols.map((c) => (c === "flat" ? r.number : c === "status" ? r.status : r[IMPORT_COLUMNS[c] as keyof typeof r]))),
  ]);
  const file = `${project.name.replace(/[^\w-]+/g, "_")}_owners.csv`;
  return new Response("﻿" + csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"` },
  });
});

/** Import owner details from a CSV body. */
export const POST = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editFlats");
  await ownProject(id, user.companyId);
  const text = await req.text();
  if (text.length > 2 * 1024 * 1024) throw new HttpError(413, "CSV must be 2 MB or smaller");
  return NextResponse.json(await importOwners(db, id, text, user.id));
});
