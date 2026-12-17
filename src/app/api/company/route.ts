import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, readJson, requireUser, route } from "@/lib/api";
import { CompanyInput } from "@/lib/validators";
import { can } from "@/lib/permissions";

export const GET = route(async () => {
  const user = await requireUser();
  if (!user.companyId) return NextResponse.json(null);
  const company = await db.company.findUnique({ where: { id: user.companyId } });
  return NextResponse.json(company);
});

export const PUT = route(async (req) => {
  const user = await requireUser();
  const data = CompanyInput.parse(await readJson(req));

  if (!user.companyId) {
    // first save: create the company and make this user its owner
    const company = await db.$transaction(async (tx) => {
      const c = await tx.company.create({ data });
      await tx.user.update({ where: { id: user.id }, data: { companyId: c.id, role: "OWNER" } });
      return c;
    });
    return NextResponse.json(company, { status: 201 });
  }

  if (!can(user.role, "editCompany")) throw new HttpError(403, "Only the owner can edit company details");
  const company = await db.company.update({ where: { id: user.companyId }, data });
  return NextResponse.json(company);
});
