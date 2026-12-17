import "server-only";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";

export async function getCurrentUser() {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return db.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, companyId: true },
  });
}
export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** For server pages: user must be logged in. */
export async function requirePageUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For server pages: user must be logged in and have a company. */
export async function requirePageCompanyUser() {
  const user = await requirePageUser();
  if (!user.companyId) redirect("/company");
  return user as CurrentUser & { companyId: string };
}
