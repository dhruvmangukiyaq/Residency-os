"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Props = { userName: string; role: string; companyName: string | null; logout: () => Promise<void> };

export function AppHeader({ userName, role, companyName, logout }: Props) {
  const path = usePathname();
  const projectMatch = path.match(/^\/projects\/([^/]+)/);
  const projectId = projectMatch?.[1];

  const p = (sub: string) => (projectId ? `/projects/${projectId}/${sub}` : null);
  const steps = [
    { n: 1, label: "Company", href: "/company", active: path.startsWith("/company") },
    { n: 2, label: "Buildings", href: p("buildings") ?? "/projects", active: path === "/projects" || path.endsWith("/buildings") },
    { n: 3, label: "Site plan", href: p("site-plan"), active: path.endsWith("/site-plan") },
    { n: 4, label: "3D Residency", href: p("residency"), active: path.endsWith("/residency") },
    { n: 5, label: "Owners", href: p("owners"), active: path.endsWith("/owners") || path.includes("/flats/") },
  ];

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-bold">
          <span className="grid size-8 place-items-center rounded-lg bg-brand text-white">N</span>
          <span className="hidden sm:inline">Nirman 3D</span>
        </Link>
        <nav className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto" aria-label="Steps">
          {steps.map((s) =>
            s.href ? (
              <Link
                key={s.n}
                href={s.href}
                aria-current={s.active ? "step" : undefined}
                className={`flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm ${s.active ? "bg-ink text-white" : "text-muted hover:bg-white"}`}
              >
                <span className={`grid size-5 place-items-center rounded-full text-xs ${s.active ? "bg-white text-ink" : "bg-line"}`}>{s.n}</span>
                {s.label}
              </Link>
            ) : (
              <span key={s.n} className="flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-sm text-muted/60" title="Open a residency first">
                <span className="grid size-5 place-items-center rounded-full bg-line text-xs">{s.n}</span>
                {s.label}
              </span>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="hidden text-right leading-tight md:block">
            <span className="block font-semibold">{companyName ?? "No company yet"}</span>
            <span className="text-xs text-muted">{userName} · {role.toLowerCase()}</span>
          </span>
          <form action={logout}>
            <button className="btn">Log out</button>
          </form>
        </div>
      </div>
    </header>
  );
}
