import { STATUS_COLOR, STATUS_LABEL, type FlatStatusValue } from "@/lib/constants";

export function StatusChip({ status }: { status: FlatStatusValue }) {
  return (
    <span className="inline-block rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: STATUS_COLOR[status] }}>
      {STATUS_LABEL[status]}
    </span>
  );
}
