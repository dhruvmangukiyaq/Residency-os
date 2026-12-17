import { AppHeader } from "@/components/AppHeader";
import { signOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { requirePageUser } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser();
  const company = user.companyId
    ? await db.company.findUnique({ where: { id: user.companyId }, select: { name: true } })
    : null;

  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <>
      <AppHeader userName={user.name ?? user.email} role={user.role} companyName={company?.name ?? null} logout={logout} />
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </>
  );
}
