import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { HttpError, readJson, requireCompanyUser, route } from "@/lib/api";
import { TeamMemberInput } from "@/lib/validators";

const select = { id: true, email: true, name: true, role: true, createdAt: true } as const;

export const GET = route(async () => {
  const user = await requireCompanyUser();
  const users = await db.user.findMany({ where: { companyId: user.companyId }, select, orderBy: { createdAt: "asc" } });
  return NextResponse.json(users);
});

export const POST = route(async (req) => {
  const user = await requireCompanyUser("manageTeam");
  const input = TeamMemberInput.parse(await readJson(req));
  const exists = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new HttpError(409, "An account with this email already exists");
  const member = await db.user.create({
    data: {
      email: input.email,
      name: input.name,
      role: input.role,
      companyId: user.companyId,
      passwordHash: await bcrypt.hash(input.password, 12),
    },
    select,
  });
  return NextResponse.json(member, { status: 201 });
});
