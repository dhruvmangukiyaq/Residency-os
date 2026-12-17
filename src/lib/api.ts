import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import { getCurrentUser, type CurrentUser } from "./session";
import { can, type Action } from "./permissions";

export class HttpError extends Error {
  constructor(public status: number, message: string, public data?: unknown) {
    super(message);
  }
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please log in");
  return user;
}

export async function requireCompanyUser(action?: Action) {
  const user = await requireUser();
  if (!user.companyId) throw new HttpError(400, "Add your company details first");
  if (action && !can(user.role, action)) throw new HttpError(403, "You do not have permission to do this");
  return user as CurrentUser & { companyId: string };
}

export async function readJson(req: Request) {
  try {
    return await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
}

type Handler<C> = (req: Request, ctx: C) => Promise<Response>;

/** Wraps a route handler: turns thrown errors into JSON responses. */
export function route<C>(fn: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await fn(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message, ...(err.data ? { data: err.data } : {}) }, { status: err.status });
      }
      if (err instanceof ZodError) {
        const issue = err.issues[0];
        return NextResponse.json(
          { error: issue?.message ?? "Invalid input", path: issue?.path, issues: err.issues },
          { status: 400 },
        );
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
        return NextResponse.json({ error: "That value is already taken" }, { status: 409 });
      }
      console.error("[api]", err instanceof Error ? err.message : err);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}
