import { notFound } from "next/navigation";
import { BuildingsEditor } from "@/components/buildings/BuildingsEditor";
import { can } from "@/lib/permissions";
import { loadProject } from "@/lib/projects";
import { requirePageCompanyUser } from "@/lib/session";

export const metadata = { title: "Buildings" };

export default async function BuildingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requirePageCompanyUser();
  const project = await loadProject(id, user.companyId, { withBuyers: false });
  if (!project) notFound();
  return <BuildingsEditor key={project.id} project={project} canEdit={can(user.role, "editBuildings")} />;
}
