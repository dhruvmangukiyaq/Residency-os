import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { HttpError, readJson, requireCompanyUser, route } from "@/lib/api";
import { SitePlanLayout } from "@/lib/validators";
import { siteLayout } from "@/components/residency/layout";

type Ctx = { params: Promise<{ id: string }> };

const MAX_BYTES = 8 * 1024 * 1024;

/** Only raster images we can show safely (no SVG). Checked by content, not by file name. */
function sniffImage(b: Uint8Array): string | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

async function ownProject(id: string, companyId: string) {
  const p = await db.project.findFirst({ where: { id, companyId }, select: { id: true, planWidth: true } });
  if (!p) throw new HttpError(404, "Not found");
  return p;
}

/** The site plan image itself. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser();
  await ownProject(id, user.companyId);
  const plan = await db.sitePlan.findUnique({ where: { projectId: id } });
  if (!plan) throw new HttpError(404, "No site plan");
  return new Response(new Uint8Array(plan.data), {
    headers: {
      "Content-Type": plan.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
});

/** Upload or replace the image (multipart: file, pxWidth, pxHeight). */
export const POST = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editBuildings");
  const project = await ownProject(id, user.companyId);

  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES + 64 * 1024) throw new HttpError(413, "Image must be 8 MB or smaller");
  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Send the image as multipart form data");
  });
  const file = form.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Choose an image file");
  if (file.size > MAX_BYTES) throw new HttpError(413, "Image must be 8 MB or smaller");
  const pxWidth = Number(form.get("pxWidth")), pxHeight = Number(form.get("pxHeight"));
  if (![pxWidth, pxHeight].every((n) => Number.isInteger(n) && n > 0 && n <= 20000)) throw new HttpError(400, "Could not read the image size");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(bytes);
  if (!mime) throw new HttpError(415, "Use a PNG, JPG or WebP image");

  await db.$transaction(async (tx) => {
    await tx.sitePlan.upsert({
      where: { projectId: id },
      create: { projectId: id, mime, data: bytes, pxWidth, pxHeight },
      update: { mime, data: bytes, pxWidth, pxHeight },
    });
    if (project.planWidth == null) {
      // first upload: size the plot like the automatic layout and start buildings on that grid
      const buildings = await tx.building.findMany({ where: { projectId: id }, orderBy: { sortOrder: "asc" } });
      const auto = siteLayout(buildings);
      await tx.project.update({ where: { id }, data: { planWidth: Math.round(Math.max(60, auto.PW)) } });
      for (const [i, b] of buildings.entries()) {
        if (b.posX == null || b.posZ == null) {
          await tx.building.update({ where: { id: b.id }, data: { posX: auto.positions[i].x, posZ: auto.positions[i].z } });
        }
      }
    }
  });
  return NextResponse.json({ ok: true }, { status: 201 });
});

/** Save plot width and building positions on the plan. */
export const PATCH = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editBuildings");
  await ownProject(id, user.companyId);
  const input = SitePlanLayout.parse(await readJson(req));
  const ids = new Set((await db.building.findMany({ where: { projectId: id }, select: { id: true } })).map((b) => b.id));
  for (const b of input.buildings) if (!ids.has(b.id)) throw new HttpError(400, `Unknown building ${b.id}`);

  await db.$transaction([
    db.project.update({ where: { id }, data: { planWidth: input.planWidth } }),
    ...input.buildings.map((b) =>
      db.building.update({ where: { id: b.id }, data: { posX: b.posX, posZ: b.posZ, rotation: b.rotation } }),
    ),
  ]);
  return NextResponse.json({ ok: true });
});

/** Remove the plan and go back to the automatic layout. */
export const DELETE = route<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const user = await requireCompanyUser("editBuildings");
  await ownProject(id, user.companyId);
  await db.$transaction([
    db.sitePlan.deleteMany({ where: { projectId: id } }),
    db.project.update({ where: { id }, data: { planWidth: null } }),
    db.building.updateMany({ where: { projectId: id }, data: { posX: null, posZ: null, rotation: 0 } }),
  ]);
  return new Response(null, { status: 204 });
});
