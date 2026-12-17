import { notFound } from "next/navigation";
import { FlatDetail } from "@/components/owners/FlatDetail";
import { db } from "@/lib/db";
import { can } from "@/lib/permissions";
import { toOwnerRow } from "@/lib/projects";
import { requirePageCompanyUser } from "@/lib/session";

export const metadata = { title: "Flat details" };

export default async function FlatPage({ params }: { params: Promise<{ id: string; flatId: string }> }) {
  const { id, flatId } = await params;
  const user = await requirePageCompanyUser();
  const flat = await db.flat.findFirst({
    where: { id: flatId, building: { projectId: id, project: { companyId: user.companyId } } },
    include: {
      building: { select: { name: true, project: { select: { name: true } } } },
      logs: { orderBy: { createdAt: "desc" }, take: 50 },
    },
  });
  if (!flat) notFound();

  const canSeeOwner = can(user.role, "viewBuyers");
  const users = await db.user.findMany({
    where: { id: { in: [...new Set(flat.logs.map((l) => l.userId))] }, companyId: user.companyId },
    select: { id: true, name: true, email: true },
  });
  const who = new Map(users.map((u) => [u.id, u.name ?? u.email]));

  const row = toOwnerRow(flat);
  const hidden = { ownerName: null, ownerPhone: null, ownerAltPhone: null, ownerEmail: null, ownerAddress: null, bookingDate: null, price: null, amountPaid: null, notes: null };

  return (
    <FlatDetail
      projectId={id}
      projectName={flat.building.project.name}
      flat={{ ...row, ...(canSeeOwner ? {} : hidden), areaSqft: flat.areaSqft }}
      history={flat.logs.map((l) => ({ id: l.id, from: l.from, to: l.to, by: who.get(l.userId) ?? "a former user", at: l.createdAt.toISOString() }))}
      canEdit={can(user.role, "editFlats")}
      canSeeOwner={canSeeOwner}
    />
  );
}
