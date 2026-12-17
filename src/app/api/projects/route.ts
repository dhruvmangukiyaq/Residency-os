import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { readJson, requireCompanyUser, route } from "@/lib/api";
import { ProjectInput } from "@/lib/validators";
import { listProjects } from "@/lib/projects";

export const GET = route(async () => {
  const user = await requireCompanyUser();
  return NextResponse.json(await listProjects(user.companyId));
});

export const POST = route(async (req) => {
  const user = await requireCompanyUser("editBuildings");
  const data = ProjectInput.parse(await readJson(req));
  const project = await db.project.create({ data: { ...data, companyId: user.companyId } });
  return NextResponse.json(project, { status: 201 });
});
