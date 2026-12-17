import Link from "next/link";
import { NewProjectForm } from "@/components/projects/NewProjectForm";
import { can } from "@/lib/permissions";
import { listProjects } from "@/lib/projects";
import { requirePageCompanyUser } from "@/lib/session";

export const metadata = { title: "Residencies" };

export default async function ProjectsPage() {
  const user = await requirePageCompanyUser();
  const projects = await listProjects(user.companyId);
  const canEdit = can(user.role, "editBuildings");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Residencies</h1>
          <p className="text-sm text-muted">Each residency has its own buildings, flats and sales.</p>
        </div>
        {canEdit && <NewProjectForm />}
      </div>

      {projects.length === 0 ? (
        <div className="card p-10 text-center text-muted">
          No residencies yet.{canEdit ? " Create your first one to add buildings." : ""}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((p) => {
            const soldPct = p.total ? Math.round((p.sold / p.total) * 100) : 0;
            const bookedPct = p.total ? Math.round((p.booked / p.total) * 100) : 0;
            return (
              <li key={p.id} className="card flex flex-col p-5">
                <h2 className="text-lg font-bold">{p.name}</h2>
                <p className="text-sm text-muted">{p.location || "No location"}</p>
                <dl className="tabular mt-4 grid grid-cols-3 gap-2 text-sm">
                  <div><dt className="text-xs text-muted">Buildings</dt><dd className="font-semibold">{p.buildings}</dd></div>
                  <div><dt className="text-xs text-muted">Flats</dt><dd className="font-semibold">{p.total}</dd></div>
                  <div><dt className="text-xs text-muted">Sold</dt><dd className="font-semibold">{soldPct}%</dd></div>
                </dl>
                <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-available/25" aria-label={`${soldPct}% sold, ${bookedPct}% booked`}>
                  <span className="bg-sold" style={{ width: `${soldPct}%` }} />
                  <span className="bg-booked" style={{ width: `${bookedPct}%` }} />
                </div>
                <div className="mt-5 flex gap-2">
                  <Link href={`/projects/${p.id}/buildings`} className="btn flex-1">Buildings</Link>
                  <Link href={`/projects/${p.id}/residency`} className="btn btn-primary flex-1">Open 3D</Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
