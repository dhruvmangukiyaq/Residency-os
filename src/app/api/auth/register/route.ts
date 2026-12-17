import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { HttpError, readJson, route } from "@/lib/api";
import { RegisterInput } from "@/lib/validators";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const POST = route(async (req) => {
  if (!rateLimit(`register:${clientIp(req.headers)}`, 5).ok) throw new HttpError(429, "Too many attempts, try again in a minute");
  const input = RegisterInput.parse(await readJson(req));
  const exists = await db.user.findUnique({ where: { email: input.email }, select: { id: true } });
  if (exists) throw new HttpError(409, "An account with this email already exists", { field: "email" });
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await db.user.create({
    data: { email: input.email, name: input.name, passwordHash, role: "OWNER" },
    select: { id: true, email: true },
  });
  return NextResponse.json(user, { status: 201 });
});
