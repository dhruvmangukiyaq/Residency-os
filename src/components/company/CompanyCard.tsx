export type CompanyFields = {
  name: string;
  owner: string;
  phone: string;
  email: string;
  address: string;
  reraNo: string;
  gstNo: string;
  year: string;
  logoUrl: string;
};

export function CompanyCard({ c }: { c: CompanyFields }) {
  const initials = (c.name || "Your company")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const rows: [string, string][] = [
    ["Owner", c.owner],
    ["Phone", c.phone],
    ["Email", c.email],
    ["RERA no.", c.reraNo],
    ["GST no.", c.gstNo],
    ["Established", c.year],
  ];
  return (
    <div className="card overflow-hidden">
      <div className="bg-gradient-to-br from-brand to-[#7a3a1f] p-5 text-white">
        <div className="flex items-center gap-3">
          {c.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.logoUrl} alt="" className="size-14 rounded-xl bg-white object-contain p-1" />
          ) : (
            <span className="grid size-14 place-items-center rounded-xl bg-white/15 text-xl font-bold">{initials}</span>
          )}
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{c.name || "Your company"}</p>
            <p className="truncate text-sm text-white/80">{c.address || "Address"}</p>
          </div>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="truncate font-medium">{v || "—"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
