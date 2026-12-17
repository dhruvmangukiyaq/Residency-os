import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  // pages only; API routes check the session themselves and return JSON
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
