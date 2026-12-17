import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, readJson, requireCompanyUser, route } from "@/lib/api";
import { ProjectInput } from "@/lib/validators";
import { loadProject } from "@/lib/projects";
import { can } from "@/lib/permissions";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser();
  const project = await loadProject(id, user.companyId, { withBuyers: can(user.role, "viewBuyers") });
  if (!project) throw new HttpError(404, "Not found");
  return NextResponse.json(project);
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editBuildings");
  const data = ProjectInput.partial().parse(await readJson(req));
  const { count } = await db.project.updateMany({ where: { id, companyId: user.companyId }, data });
  if (!count) throw new HttpError(404, "Not found");
  return NextResponse.json(await db.project.findUnique({ where: { id } }));
});

export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editBuildings");
  const { count } = await db.project.deleteMany({ where: { id, companyId: user.companyId } });
  if (!count) throw new HttpError(404, "Not found");
  return new Response(null, { status: 204 });
});
