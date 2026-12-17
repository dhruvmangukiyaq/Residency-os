import { notFound } from "next/navigation";
import { ResidencyView } from "@/components/residency/ResidencyView";
import { can } from "@/lib/permissions";
import { loadProject } from "@/lib/projects";
import { requirePageCompanyUser } from "@/lib/session";

export const metadata = { title: "3D Residency" };

export default async function ResidencyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageCompanyUser();
  const canSeeBuyers = can(user.role, "viewBuyers");
  const project = await loadProject(id, user.companyId, { withBuyers: canSeeBuyers });
  if (!project) notFound();
  return (
    <ResidencyView
      key={project.id}
      project={project}
      viewer={{
        role: user.role,
        canEditFlats: can(user.role, "editFlats"),
        canEditBuildings: can(user.role, "editBuildings"),
        canSeeBuyers,
      }}
    />
  );
}
