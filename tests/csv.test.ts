import { describe, expect, it } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";
import { FlatUpdate } from "@/lib/validators";

describe("csv", () => {
  it("parses quotes, commas and newlines", () => {
    const text = '﻿flat,owner_name,address\r\nA-101,"Patel, Ramesh","Line 1\nLine 2"\r\n\r\nA-102,"Say ""hi""",\n';
    expect(parseCsv(text)).toEqual([
      ["flat", "owner_name", "address"],
      ["A-101", "Patel, Ramesh", "Line 1\nLine 2"],
      ["A-102", 'Say "hi"', ""],
    ]);
  });
  it("round-trips and blocks formula injection", () => {
    const out = toCsv([["=HYPERLINK(1)", "a,b", -5]]);
    expect(out).toBe(`'=HYPERLINK(1),"a,b",-5\r\n`);
    expect(parseCsv(toCsv([["x\"y", "1"]]))).toEqual([["x\"y", "1"]]);
    expect(toCsv([["+91 98250 11111", "+cmd"]])).toBe("+91 98250 11111,'+cmd\r\n");
  });
});

describe("owner fields", () => {
  it("turns empty strings into null and keeps undefined", () => {
    const r = FlatUpdate.parse({ ownerName: "", ownerPhone: "  98250 " });
    expect(r.ownerName).toBeNull();
    expect(r.ownerPhone).toBe("98250");
    expect(r.ownerEmail).toBeUndefined();
  });
  it("validates email and date", () => {
    expect(FlatUpdate.safeParse({ ownerEmail: "nope" }).success).toBe(false);
    expect(FlatUpdate.safeParse({ bookingDate: "2026-02-30" }).success).toBe(false);
    expect(FlatUpdate.safeParse({ bookingDate: "2026-02-28" }).success).toBe(true);
  });
});
