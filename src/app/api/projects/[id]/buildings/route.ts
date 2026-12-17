import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, readJson, requireCompanyUser, route } from "@/lib/api";
import { BuildingsSave } from "@/lib/validators";
import { BuildingSaveConflict, UnknownBuilding, saveBuildings } from "@/lib/buildings";
import { loadProject } from "@/lib/projects";

type Ctx = { params: Promise<{ id: string }> };

/** Save the whole building table at once. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editBuildings");
  const project = await db.project.findFirst({ where: { id, companyId: user.companyId }, select: { id: true } });
  if (!project) throw new HttpError(404, "Not found");

  const { buildings, confirm } = BuildingsSave.parse(await readJson(req));
  try {
    await saveBuildings(db, id, buildings, confirm);
  } catch (err) {
    if (err instanceof BuildingSaveConflict) throw new HttpError(409, err.message, { lost: err.lost });
    if (err instanceof UnknownBuilding) throw new HttpError(400, err.message);
    throw err;
  }
  return NextResponse.json(await loadProject(id, user.companyId, { withBuyers: false }));
});
