import Link from "next/link";
import { notFound } from "next/navigation";
import { OwnersTable } from "@/components/owners/OwnersTable";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { listOwners } from "@/lib/projects";
import { requirePageCompanyUser } from "@/lib/session";

export const metadata = { title: "Flat owners" };

export default async function OwnersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageCompanyUser();
  const project = await db.project.findFirst({
    where: { id, companyId: user.companyId },
    select: { id: true, name: true, buildings: { select: { name: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!project) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Flat owners · {project.name}</h1>
          <p className="text-sm text-muted">Owner details of every flat. Click a flat to see or edit everything about its owner.</p>
        </div>
        <Link href={`/projects/${id}/residency`} className="btn">← 3D view</Link>
      </div>
      {can(user.role, "viewBuyers") ? (
        <OwnersTable
          projectId={id}
          rows={await listOwners(id)}
          buildings={project.buildings.map((b) => b.name)}
          canEdit={can(user.role, "editFlats")}
        />
      ) : (
        <div className="card p-10 text-center text-muted">Your role cannot see owner details.</div>
      )}
    </div>
  );
}
