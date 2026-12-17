import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, requireCompanyUser, route } from "@/lib/api";
import { projectStats } from "@/lib/projects";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser();
  const project = await db.project.findFirst({ where: { id, companyId: user.companyId }, select: { id: true } });
  if (!project) throw new HttpError(404, "Not found");
  return NextResponse.json(await projectStats(id));
});
