import { z } from "zod";
import { FLAT_STATUSES, FLAT_TYPES, LIMITS, ROLES } from "./constants";

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable().transform((v) => (v ? v : null));

export const RegisterInput = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(8, "Use at least 8 characters").max(200),
});

export const LoginInput = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(200),
});

export const CompanyInput = z.object({
  name: z.string().trim().min(1, "Company name is required").max(120),
  owner: optionalText(120),
  phone: optionalText(20),
  email: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || z.string().email().safeParse(v).success, "Enter a valid email"),
  address: optionalText(300),
  reraNo: optionalText(60),
  gstNo: optionalText(20),
  year: z
    .number()
    .int()
    .min(1900)
    .max(new Date().getFullYear())
    .optional()
    .nullable()
    .transform((v) => v ?? null),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^https:\/\//.test(v), "Logo must be an https:// link"),
});

export const TeamMemberInput = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
  role: z.enum(ROLES.filter((r) => r !== "OWNER") as ["ADMIN", "SALES", "VIEWER"]),
});

export const ProjectInput = z.object({
  name: z.string().trim().min(1, "Residency name is required").max(120),
  location: optionalText(200),
});

export const BuildingInput = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Building name is required").max(10),
  floors: z.number().int().min(1).max(LIMITS.floors),
  perFloor: z.number().int().min(1).max(LIMITS.perFloor),
  flatType: z.enum(FLAT_TYPES),
  color: z.string().regex(/^#[0-9a-f]{6}$/i, "Colour must be like #aabbcc"),
});
export type BuildingInputT = z.infer<typeof BuildingInput>;

export const BuildingsInput = z
  .array(BuildingInput)
  .min(1, "Add at least one building")
  .max(LIMITS.buildings)
  .refine(
    (a) => new Set(a.map((b) => b.name.toLowerCase())).size === a.length,
    "Building names must be unique",
  );

export const BuildingsSave = z.object({
  buildings: BuildingsInput,
  /** set after the user confirmed deleting booked/sold flats */
  confirm: z.boolean().optional(),
});

/** "" → null, undefined stays undefined (= leave unchanged) */
const clearable = (max: number) =>
  z.string().trim().max(max).nullable().optional().transform((v) => (v === "" ? null : v));

const isRealDate = (v: string) => {
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

const money = z.number().nonnegative().max(1e12).nullable().optional();

export const OwnerFields = z.object({
  ownerName: clearable(100),
  ownerPhone: clearable(20),
  ownerAltPhone: clearable(20),
  ownerEmail: clearable(120).refine((v) => v == null || z.string().email().safeParse(v).success, "Enter a valid email"),
  ownerAddress: clearable(300),
  bookingDate: clearable(10).refine((v) => v == null || (/^\d{4}-\d{2}-\d{2}$/.test(v) && isRealDate(v)), "Date must be YYYY-MM-DD"),
  price: money,
  amountPaid: money,
  notes: clearable(2000),
});
export const OWNER_KEYS = Object.keys(OwnerFields.shape) as (keyof typeof OwnerFields.shape)[];

export const FlatUpdate = OwnerFields.extend({ status: z.enum(FLAT_STATUSES).optional() });
export type FlatUpdateT = z.infer<typeof FlatUpdate>;

export const SitePlanLayout = z.object({
  planWidth: z.number().min(10, "Plot width must be at least 10 m").max(5000),
  buildings: z
    .array(
      z.object({
        id: z.string(),
        posX: z.number().min(-5000).max(5000).nullable(),
        posZ: z.number().min(-5000).max(5000).nullable(),
        rotation: z.number().min(-360).max(360),
      }),
    )
    .max(LIMITS.buildings),
});
