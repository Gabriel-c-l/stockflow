import { describe, expect, it } from "vitest";
import { createReportSchema, reportIdSchema } from "./types/report";

describe("Report request schemas", () => {
  it("accepts an inventory overview report", () => {
    expect(createReportSchema.parse({ type: "INVENTORY_OVERVIEW" })).toEqual({
      type: "INVENTORY_OVERVIEW",
    });
  });

  it("accepts a movement history report with filters", () => {
    expect(createReportSchema.parse({
      type: "MOVEMENT_HISTORY",
      dateFrom: "2026-11-01",
      dateTo: "2026-11-27",
      timeZone: "America/Sao_Paulo",
      movementType: "ENTRY",
    })).toMatchObject({
      type: "MOVEMENT_HISTORY",
      dateFrom: "2026-11-01",
      dateTo: "2026-11-27",
      timeZone: "America/Sao_Paulo",
      movementType: "ENTRY",
    });
  });

  it("rejects unknown time zones and time zones on non-movement reports", () => {
    expect(createReportSchema.safeParse({
      type: "MOVEMENT_HISTORY",
      timeZone: "Not/A_Timezone",
    }).success).toBe(false);
    expect(createReportSchema.safeParse({
      type: "INVENTORY_OVERVIEW",
      timeZone: "America/Sao_Paulo",
    }).success).toBe(false);
  });

  it("rejects an inverted date range", () => {
    expect(createReportSchema.safeParse({
      type: "MOVEMENT_HISTORY",
      dateFrom: "2026-11-28",
      dateTo: "2026-11-27",
    }).success).toBe(false);
  });

  it("rejects movement filters on inventory and low-stock report types", () => {
    expect(createReportSchema.safeParse({
      type: "INVENTORY_OVERVIEW",
      movementType: "ENTRY",
    }).success).toBe(false);
    expect(createReportSchema.safeParse({
      type: "LOW_STOCK",
      dateFrom: "2026-11-01",
    }).success).toBe(false);
  });

  it("rejects invalid calendar dates and unknown fields", () => {
    expect(createReportSchema.safeParse({
      type: "MOVEMENT_HISTORY",
      dateFrom: "2026-02-30",
    }).success).toBe(false);
    expect(createReportSchema.safeParse({
      type: "LOW_STOCK",
      includeInactive: true,
    }).success).toBe(false);
  });

  it("validates report identifiers as UUIDs", () => {
    expect(reportIdSchema.safeParse("not-a-uuid").success).toBe(false);
    expect(reportIdSchema.safeParse("00000000-0000-4000-8000-000000000001").success).toBe(true);
  });
});
