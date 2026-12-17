export const FLAT_TYPES = ["BHK1", "BHK2", "BHK3", "BHK4", "PENTHOUSE", "SHOP"] as const;
export type FlatTypeValue = (typeof FLAT_TYPES)[number];

export const FLAT_TYPE_LABEL: Record<FlatTypeValue, string> = {
  BHK1: "1 BHK",
  BHK2: "2 BHK",
  BHK3: "3 BHK",
  BHK4: "4 BHK",
  PENTHOUSE: "Penthouse",
  SHOP: "Shop",
};

export const FLAT_STATUSES = ["AVAILABLE", "BOOKED", "SOLD"] as const;
export type FlatStatusValue = (typeof FLAT_STATUSES)[number];

export const STATUS_LABEL: Record<FlatStatusValue, string> = {
  AVAILABLE: "Available",
  BOOKED: "Booked",
  SOLD: "Sold",
};

export const STATUS_COLOR: Record<FlatStatusValue, string> = {
  AVAILABLE: "#4f8fb8",
  BOOKED: "#e9a521",
  SOLD: "#c8371e",
};

export const SELECTED_COLOR = "#ffe14d";

export const ROLES = ["OWNER", "ADMIN", "SALES", "VIEWER"] as const;
export type RoleValue = (typeof ROLES)[number];

export const LIMITS = { buildings: 16, floors: 40, perFloor: 8 } as const;

export const BUILDING_COLORS = [
  "#efe9df", "#e3d5c3", "#d9e4ec", "#e8dcd9", "#dfe8d8", "#ece3c8", "#d8d6e8", "#f0e0cc",
];
