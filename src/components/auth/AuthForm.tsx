"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { api, ApiError } from "@/lib/fetcher";

type Mode = "login" | "register";
type Errors = Partial<Record<"name" | "email" | "password" | "form", string>>;

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    const name = String(form.get("name") ?? "");

    const next: Errors = {};
    if (mode === "register" && !name.trim()) next.name = "Name is required";
    if (!/^\S+@\S+\.\S+$/.test(email)) next.email = "Enter a valid email";
    if (mode === "register" ? password.length < 8 : !password) next.password = mode === "register" ? "Use at least 8 characters" : "Enter your password";
    setErrors(next);
    if (Object.keys(next).length) return;

    setBusy(true);
    try {
      if (mode === "register") {
        try {
          await api("/api/auth/register", { method: "POST", body: { name, email, password } });
        } catch (err) {
          if (err instanceof ApiError) {
            const field = (err.body.data as { field?: string } | undefined)?.field ?? (err.body.path as string[] | undefined)?.[0];
            setErrors(field === "email" || field === "password" || field === "name" ? { [field]: err.message } : { form: err.message });
            return;
          }
          throw err;
        }
      }
      const res = await signIn("credentials", { email, password, redirect: false });
      if (res?.error) {
        setErrors({ form: res.code === "rate_limited" ? "Too many attempts. Wait a minute and try again." : "Email or password is wrong" });
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setErrors({ form: "Could not reach the server. Try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="card space-y-4 p-6">
      <div>
        <h1 className="text-xl font-bold">{mode === "login" ? "Log in" : "Create your account"}</h1>
        <p className="text-sm text-muted">
          {mode === "login" ? "Manage your residencies and flat sales." : "For builders and developers."}
        </p>
      </div>
      {mode === "register" && (
        <label className="field">
          <span>Your name</span>
          <input name="name" className="input" autoComplete="name" aria-invalid={!!errors.name} />
          {errors.name && <span className="error">{errors.name}</span>}
        </label>
      )}
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" className="input" autoComplete="email" aria-invalid={!!errors.email} />
        {errors.email && <span className="error">{errors.email}</span>}
      </label>
      <label className="field">
        <span>Password</span>
        <input
          name="password"
          type="password"
          className="input"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          aria-invalid={!!errors.password}
        />
        {errors.password && <span className="error">{errors.password}</span>}
      </label>
      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? (
          <>New here? <Link href="/register" className="font-semibold text-brand">Create an account</Link></>
        ) : (
          <>Already registered? <Link href="/login" className="font-semibold text-brand">Log in</Link></>
        )}
      </p>
    </form>
  );
}
