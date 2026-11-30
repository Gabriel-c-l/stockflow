import { describe, expect, it } from "vitest";
import { buildReportCsv, getReportProducts, isValidReportDateRange } from "../src/lib/reports-utils";
import type { ReportDetail } from "../src/lib/types";

const baseReport = (overrides: Partial<ReportDetail> = {}): ReportDetail => ({
  id: "report-1",
  type: "INVENTORY_OVERVIEW",
  generatedAt: "2026-11-27T12:00:00.000Z",
  details: {
    summary: { totalProducts: 1, totalUnits: 5, lowStockProducts: 0, outOfStockProducts: 0 },
    products: [{ id: "p1", sku: "SKU-1", name: "Monitor", category: "Monitores", price: "100.00", quantity: 5, minStock: 2, unit: "UN", status: "NORMAL" }],
  },
  generatedBy: { id: "user-1", name: "Gabriel" },
  _count: { movements: 0 },
  ...overrides,
});

describe("Reports presentation helpers", () => {
  it("includes out-of-stock products in low-stock report details", () => {
    const report = baseReport({
      type: "LOW_STOCK",
      details: {
        summary: { lowStockProducts: 1, outOfStockProducts: 1 },
        products: [{ id: "p1", sku: "LOW-1", name: "Low", category: "Peças", quantity: 1, minStock: 3, unit: "UN", status: "LOW_STOCK" }],
        outOfStockProducts: [{ id: "p2", sku: "EMPTY-1", name: "Empty", minStock: 2, unit: "UN" }],
      },
    });

    expect(getReportProducts(report)).toEqual([
      expect.objectContaining({ id: "p1", status: "LOW_STOCK", quantity: 1 }),
      expect.objectContaining({ id: "p2", status: "OUT_OF_STOCK", quantity: 0 }),
    ]);
  });

  it("keeps inventory product rows unchanged", () => {
    expect(getReportProducts(baseReport())).toHaveLength(1);
    expect(getReportProducts(baseReport())[0]?.id).toBe("p1");
  });

  it("exports inventory CSV with UTF-8 BOM, semicolon separators and quoted cells", () => {
    const csv = buildReportCsv(baseReport());
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"SKU";"Produto";"Categoria"');
    expect(csv).toContain('"SKU-1";"Monitor";"Monitores"');
  });

  it("neutralizes spreadsheet formulas in untrusted CSV text fields", () => {
    const report = baseReport({
      details: {
        summary: { totalProducts: 1 },
        products: [{ id: "p1", sku: "=1+1", name: "  +cmd|' /C calc'!A0", quantity: 1, minStock: 0, unit: "UN" }],
      },
    });
    const csv = buildReportCsv(report);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("'  +cmd");
  });

  it("escapes embedded quotes in CSV fields", () => {
    const csv = buildReportCsv(baseReport({
      details: {
        summary: { totalProducts: 1 },
        products: [{ id: "p1", sku: "SKU-1", name: 'Monitor "Pro"', quantity: 1, minStock: 0, unit: "UN" }],
      },
    }));
    expect(csv).toContain('"Monitor ""Pro"""');
  });

  it("exports movement history headers even when no movement matches", () => {
    const report = baseReport({
      type: "MOVEMENT_HISTORY",
      details: { summary: { totalMovements: 0, unitsReceived: 0, unitsWithdrawn: 0 }, movements: [] },
    });
    const csv = buildReportCsv(report);
    expect(csv).toContain('"Data";"Tipo";"SKU";"Produto"');
    expect(csv.split("\r\n")).toHaveLength(1);
  });

  it("accepts an inclusive date range and rejects an inverted one", () => {
    expect(isValidReportDateRange("2026-11-01", "2026-11-27")).toBe(true);
    expect(isValidReportDateRange("2026-11-27", "2026-11-27")).toBe(true);
    expect(isValidReportDateRange("2026-11-28", "2026-11-27")).toBe(false);
  });
});
