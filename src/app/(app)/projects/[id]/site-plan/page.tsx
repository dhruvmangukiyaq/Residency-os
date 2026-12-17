import { notFound } from "next/navigation";
import { SitePlanEditor } from "@/components/siteplan/SitePlanEditor";
import { can } from "@/lib/permissions";
import { loadProject } from "@/lib/projects";
import { requirePageCompanyUser } from "@/lib/session";

export const metadata = { title: "Site plan" };

export default async function SitePlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageCompanyUser();
  const project = await loadProject(id, user.companyId, { withBuyers: false });
  if (!project) notFound();
  // remount when the image or saved layout changes so the editor starts from the saved state
  const key = `${project.sitePlan?.url ?? "none"}:${project.planWidth}`;
  return <SitePlanEditor key={key} project={project} canEdit={can(user.role, "editBuildings")} />;
}
