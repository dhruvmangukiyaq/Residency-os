import { CompanyForm } from "@/components/company/CompanyForm";
import { TeamCard } from "@/components/company/TeamCard";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { requirePageUser } from "@/lib/session";

export const metadata = { title: "Company" };

export default async function CompanyPage() {
  const user = await requirePageUser();
  const company = user.companyId ? await db.company.findUnique({ where: { id: user.companyId } }) : null;
  const members = company
    ? await db.user.findMany({
        where: { companyId: company.id },
        select: { id: true, email: true, name: true, role: true },
        orderBy: { createdAt: "asc" },
      })
    : [];

  const s = (v: string | number | null | undefined) => (v == null ? "" : String(v));
  const initial = {
    name: s(company?.name),
    owner: s(company?.owner ?? (company ? "" : user.name)),
    phone: s(company?.phone),
    email: s(company?.email ?? (company ? "" : user.email)),
    address: s(company?.address),
    reraNo: s(company?.reraNo),
    gstNo: s(company?.gstNo),
    year: s(company?.year),
    logoUrl: s(company?.logoUrl),
  };

  return (
    <>
      <CompanyForm initial={initial} isNew={!company} canEdit={!company || can(user.role, "editCompany")} />
      {company && <TeamCard initial={members} canManage={can(user.role, "manageTeam")} />}
    </>
  );
}
