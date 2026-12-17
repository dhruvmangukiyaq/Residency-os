import { LIMITS } from "@/lib/constants";

type B = { key: string; name: string; floors: number; perFloor: number; color: string };

/** Plain-div preview: height ∝ floors, width ∝ flats per floor. */
export function Skyline({ buildings }: { buildings: B[] }) {
  const maxFloors = Math.max(LIMITS.floors / 2, ...buildings.map((b) => b.floors || 0));
  return (
    <div className="card overflow-x-auto p-4" aria-label="Skyline preview">
      <div className="flex h-56 min-w-fit items-end gap-3 border-b-4 border-[#9aa58a] px-2">
        {buildings.map((b) => (
          <div key={b.key} className="flex flex-col items-center gap-1">
            <div
              className="rounded-t-sm border border-black/10 shadow-sm transition-[height,width] duration-200"
              style={{
                height: `${Math.max(4, ((b.floors || 0) / maxFloors) * 200)}px`,
                width: `${Math.max(14, (b.perFloor || 1) * 12)}px`,
                backgroundColor: b.color,
                backgroundImage:
                  "repeating-linear-gradient(to top, transparent 0 4px, rgb(0 0 0 / .12) 4px 5px), repeating-linear-gradient(to right, transparent 0 5px, rgb(255 255 255 / .35) 5px 7px)",
              }}
              title={`${b.name}: ${b.floors} floors × ${b.perFloor}`}
            />
          </div>
        ))}
      </div>
      <div className="flex min-w-fit gap-3 px-2 pt-1">
        {buildings.map((b) => (
          <span key={b.key} className="text-center text-xs font-semibold" style={{ width: `${Math.max(14, (b.perFloor || 1) * 12)}px` }}>
            {b.name}
          </span>
        ))}
      </div>
    </div>
  );
}
