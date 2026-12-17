import { describe, expect, it } from "vitest";
import { flatNumber } from "@/lib/flats";
import { can } from "@/lib/permissions";
import { BuildingsInput, CompanyInput, FlatUpdate } from "@/lib/validators";

const b = (name: string) => ({ name, floors: 10, perFloor: 4, flatType: "BHK2" as const, color: "#aabbcc" });

describe("flatNumber", () => {
  it("formats building-floor-unit", () => {
    expect(flatNumber("A", 5, 1)).toBe("A-502");
    expect(flatNumber("Tower 1", 12, 0)).toBe("Tower 1-1201");
  });
});

describe("BuildingsInput", () => {
  it("accepts a valid table", () => {
    expect(BuildingsInput.safeParse([b("A"), b("B")]).success).toBe(true);
  });
  it("rejects duplicate names (case-insensitive)", () => {
    const r = BuildingsInput.safeParse([b("A"), b("a")]);
    expect(r.success).toBe(false);
  });
  it("enforces limits", () => {
    expect(BuildingsInput.safeParse([{ ...b("A"), floors: 41 }]).success).toBe(false);
    expect(BuildingsInput.safeParse([{ ...b("A"), perFloor: 9 }]).success).toBe(false);
    expect(BuildingsInput.safeParse(Array.from({ length: 17 }, (_, i) => b(`B${i}`))).success).toBe(false);
    expect(BuildingsInput.safeParse([]).success).toBe(false);
  });
  it("rejects bad colours", () => {
    expect(BuildingsInput.safeParse([{ ...b("A"), color: "red" }]).success).toBe(false);
  });
});

describe("FlatUpdate", () => {
  it("only allows known statuses", () => {
    expect(FlatUpdate.safeParse({ status: "SOLD" }).success).toBe(true);
    expect(FlatUpdate.safeParse({}).success).toBe(true);
    expect(FlatUpdate.safeParse({ status: "GONE" }).success).toBe(false);
    expect(FlatUpdate.safeParse({ status: "SOLD", price: -1 }).success).toBe(false);
  });
});

describe("CompanyInput", () => {
  it("requires a name and turns empty strings into null", () => {
    expect(CompanyInput.safeParse({ name: "" }).success).toBe(false);
    const r = CompanyInput.parse({ name: "X", phone: "", year: null });
    expect(r.phone).toBeNull();
  });
  it("rejects non-https logos", () => {
    expect(CompanyInput.safeParse({ name: "X", logoUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("roles", () => {
  it("matches the permission table", () => {
    expect(can("OWNER", "editCompany")).toBe(true);
    expect(can("ADMIN", "editCompany")).toBe(false);
    expect(can("ADMIN", "editBuildings")).toBe(true);
    expect(can("SALES", "editBuildings")).toBe(false);
    expect(can("SALES", "editFlats")).toBe(true);
    expect(can("VIEWER", "editFlats")).toBe(false);
    expect(can("VIEWER", "viewBuyers")).toBe(false);
  });
});
