import { STATUS_COLOR, STATUS_LABEL, FLAT_STATUSES } from "@/lib/constants";
import type { ProjectDTO, Stats } from "@/types";

export function computeStats(flats: { status: string }[]): Stats {
  let available = 0, booked = 0, sold = 0;
  for (const f of flats) {
    if (f.status === "SOLD") sold++;
    else if (f.status === "BOOKED") booked++;
    else available++;
  }
  return { available, booked, sold, total: available + booked + sold };
}

export function SalesPanel({ project }: { project: ProjectDTO }) {
  const all = computeStats(project.buildings.flatMap((b) => b.flats));
  const pct = (n: number) => (all.total ? Math.round((n / all.total) * 100) : 0);
  const key = { AVAILABLE: "available", BOOKED: "booked", SOLD: "sold" } as const;

  return (
    <section className="card p-4">
      <h2 className="text-sm font-bold">Sales overview</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {FLAT_STATUSES.map((s) => (
          <div key={s} className="rounded-lg bg-paper p-2">
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <span className="size-2.5 rounded-full" style={{ background: STATUS_COLOR[s] }} />
              {STATUS_LABEL[s]}
            </p>
            <p className="tabular text-lg font-bold">{all[key[s]]}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex h-2.5 overflow-hidden rounded-full" style={{ background: STATUS_COLOR.AVAILABLE }} role="img" aria-label={`${pct(all.sold)}% sold, ${pct(all.booked)}% booked`}>
        <span style={{ width: `${pct(all.sold)}%`, background: STATUS_COLOR.SOLD }} />
        <span style={{ width: `${pct(all.booked)}%`, background: STATUS_COLOR.BOOKED }} />
      </div>
      <p className="tabular mt-1 text-xs text-muted">
        {all.total} flats · {pct(all.sold)}% sold · {pct(all.booked)}% booked
      </p>
      {project.buildings.length > 1 && (
        <table className="tabular mt-3 w-full text-xs">
          <thead className="text-muted">
            <tr>
              <th className="py-1 text-left font-medium">Building</th>
              <th className="text-right font-medium">Avail.</th>
              <th className="text-right font-medium">Booked</th>
              <th className="text-right font-medium">Sold</th>
            </tr>
          </thead>
          <tbody>
            {project.buildings.map((b) => {
              const s = computeStats(b.flats);
              return (
                <tr key={b.id} className="border-t border-line">
                  <td className="py-1 font-semibold">{b.name}</td>
                  <td className="text-right">{s.available}</td>
                  <td className="text-right">{s.booked}</td>
                  <td className="text-right">{s.sold}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
