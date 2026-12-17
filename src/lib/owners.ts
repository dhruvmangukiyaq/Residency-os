import type { FlatStatus, Prisma, PrismaClient } from "@prisma/client";
import { parseCsv } from "./csv";
import { FlatUpdate, OWNER_KEYS, type FlatUpdateT } from "./validators";

type Tx = Prisma.TransactionClient;

const EMPTY_OWNER = {
  ownerName: null, ownerPhone: null, ownerAltPhone: null, ownerEmail: null,
  ownerAddress: null, bookingDate: null, amountPaid: null, notes: null,
} as const;

/**
 * Apply a status / owner update to one flat and log status changes.
 * - Marking a flat Available removes its owner details.
 * - Adding an owner name to an Available flat marks it Booked.
 */
export async function applyFlatUpdate(tx: Tx, flat: { id: string; status: FlatStatus; ownerName?: string | null }, input: Partial<FlatUpdateT>, userId: string) {
  const data: Prisma.FlatUpdateInput = {};
  for (const k of OWNER_KEYS) {
    const v = input[k];
    if (v === undefined) continue;
    if (k === "bookingDate") data.bookingDate = v === null ? null : new Date(`${v}T00:00:00Z`);
    else (data as Record<string, unknown>)[k] = v;
  }

  let status = input.status ?? flat.status;
  if (!input.status && flat.status === "AVAILABLE" && input.ownerName) status = "BOOKED";
  if (status === "AVAILABLE") Object.assign(data, EMPTY_OWNER);
  data.status = status;

  const updated = await tx.flat.update({ where: { id: flat.id }, data });
  if (status !== flat.status) {
    await tx.flatStatusLog.create({ data: { flatId: flat.id, from: flat.status, to: status, userId } });
  }
  return updated;
}

/** CSV columns (header names, case-insensitive). Only `flat` is required. */
export const IMPORT_COLUMNS = {
  flat: "flat",
  status: "status",
  owner_name: "ownerName",
  owner_phone: "ownerPhone",
  alt_phone: "ownerAltPhone",
  email: "ownerEmail",
  address: "ownerAddress",
  booking_date: "bookingDate",
  price: "price",
  amount_paid: "amountPaid",
  notes: "notes",
} as const;

export type ImportResult = { updated: number; errors: { line: number; message: string }[] };

const toNumber = (s: string) => {
  const n = Number(s.replace(/[₹,\s]/g, ""));
  return Number.isFinite(n) ? n : NaN;
};

/** Turn date text into YYYY-MM-DD; accepts YYYY-MM-DD and DD/MM/YYYY (or DD-MM-YYYY). */
const toIsoDate = (s: string) => {
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : s;
};

/**
 * Import owner details from CSV into one project's flats.
 * Empty cells leave the value unchanged. Rows with errors are skipped and reported.
 */
export async function importOwners(db: PrismaClient, projectId: string, csv: string, userId: string): Promise<ImportResult> {
  const rows = parseCsv(csv);
  if (!rows.length) return { updated: 0, errors: [{ line: 1, message: "The file is empty" }] };
  const header = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const flatCol = header.indexOf("flat");
  if (flatCol < 0) return { updated: 0, errors: [{ line: 1, message: 'Missing a "flat" column (for example A-502)' }] };

  const flats = await db.flat.findMany({
    where: { building: { projectId } },
    select: { id: true, number: true, status: true, ownerName: true },
  });
  const byNumber = new Map(flats.map((f) => [f.number.toLowerCase(), f]));

  const errors: ImportResult["errors"] = [];
  const work: { flat: (typeof flats)[number]; input: FlatUpdateT }[] = [];
  const seen = new Set<string>();

  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const number = (cells[flatCol] ?? "").trim();
    const flat = byNumber.get(number.toLowerCase());
    if (!flat) return errors.push({ line, message: `Flat "${number}" not found in this residency` });
    if (seen.has(flat.id)) return errors.push({ line, message: `Flat ${flat.number} appears twice` });
    seen.add(flat.id);

    const raw: Record<string, unknown> = {};
    header.forEach((h, c) => {
      const key = IMPORT_COLUMNS[h as keyof typeof IMPORT_COLUMNS];
      const v = (cells[c] ?? "").trim();
      if (!key || key === "flat" || v === "") return;
      if (key === "status") raw.status = v.toUpperCase();
      else if (key === "price" || key === "amountPaid") raw[key] = toNumber(v);
      else if (key === "bookingDate") raw[key] = toIsoDate(v);
      else raw[key] = v;
    });
    const parsed = FlatUpdate.safeParse(raw);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      return errors.push({ line, message: `${flat.number}: ${issue.path.join(".") || "row"} – ${issue.message}` });
    }
    work.push({ flat, input: parsed.data });
  });

  if (work.length) {
    await db.$transaction(
      async (tx) => {
        for (const w of work) await applyFlatUpdate(tx, w.flat, w.input, userId);
      },
      { timeout: 60_000 },
    );
  }
  return { updated: work.length, errors };
}
