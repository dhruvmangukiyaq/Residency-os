import type { FlatStatusValue, FlatTypeValue, RoleValue } from "@/lib/constants";

export type FlatDTO = {
  id: string;
  floor: number;
  unit: number;
  number: string;
  type: FlatTypeValue;
  status: FlatStatusValue;
  /** owner fields are null for roles that may not see owners */
  ownerName: string | null;
  ownerPhone: string | null;
};

export type BuildingDTO = {
  id: string;
  name: string;
  floors: number;
  perFloor: number;
  flatType: FlatTypeValue;
  color: string;
  sortOrder: number;
  posX: number | null;
  posZ: number | null;
  rotation: number;
  flats: FlatDTO[];
};

export type ProjectDTO = {
  id: string;
  name: string;
  location: string | null;
  planWidth: number | null;
  sitePlan: { url: string; pxWidth: number; pxHeight: number } | null;
  buildings: BuildingDTO[];
};

export type OwnerRow = {
  id: string;
  number: string;
  building: string;
  floor: number;
  type: FlatDTO["type"];
  status: FlatDTO["status"];
  ownerName: string | null;
  ownerPhone: string | null;
  ownerAltPhone: string | null;
  ownerEmail: string | null;
  ownerAddress: string | null;
  bookingDate: string | null;
  price: number | null;
  amountPaid: number | null;
  notes: string | null;
};

export type Stats = { available: number; booked: number; sold: number; total: number };

export type Viewer = { role: RoleValue; canEditFlats: boolean; canEditBuildings: boolean };
