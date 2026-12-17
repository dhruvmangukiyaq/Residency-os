import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, readJson, requireCompanyUser, route } from "@/lib/api";
import { FlatUpdate } from "@/lib/validators";
import { applyFlatUpdate } from "@/lib/owners";
import { toOwnerRow } from "@/lib/projects";

type Ctx = { params: Promise<{ id: string }> };

/** Change status and/or owner details of one flat. */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editFlats");
  const input = FlatUpdate.parse(await readJson(req));

  const flat = await db.flat.findFirst({
    where: { id, building: { project: { companyId: user.companyId } } },
    select: { id: true, status: true, ownerName: true },
  });
  if (!flat) throw new HttpError(404, "Not found");

  await db.$transaction((tx) => applyFlatUpdate(tx, flat, input, user.id));
  const fresh = await db.flat.findUniqueOrThrow({ where: { id }, include: { building: { select: { name: true } } } });
  return NextResponse.json(toOwnerRow(fresh));
});
