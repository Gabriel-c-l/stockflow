import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateReport, getReportById, listReports } from "./services/report.service";

const mocks = vi.hoisted(() => {
  const tx = {
    product: { findMany: vi.fn() },
    stockMovement: { findMany: vi.fn(), count: vi.fn(), groupBy: vi.fn() },
    report: { create: vi.fn() },
  };
  return {
    tx,
    prisma: {
      $transaction: vi.fn(),
      report: { findMany: vi.fn(), findUnique: vi.fn() },
    },
  };
});

vi.mock("./config/database", () => ({ prisma: mocks.prisma }));

describe("Reports service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.prisma.$transaction.mockImplementation(async (callback: (tx: typeof mocks.tx) => unknown) => callback(mocks.tx));
    mocks.tx.report.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: "report-1",
      type: data.type,
      generatedAt: new Date("2026-11-27T12:00:00.000Z"),
      generatedBy: { id: "user-1", name: "Gabriel" },
      _count: { movements: (data.movements as { createMany?: { data: unknown[] } } | undefined)?.createMany?.data.length ?? 0 },
    }));
  });

  it("generates and persists an inventory overview snapshot", async () => {
    mocks.tx.product.findMany.mockResolvedValue([
      {
        id: "product-1",
        sku: "SKU-1",
        name: "Monitor",
        price: { toString: () => "120.00" },
        quantity: 12,
        minStock: 3,
        unit: "UN",
        category: { id: "category-1", name: "Equipamentos" },
      },
      {
        id: "product-2",
        sku: "SKU-2",
        name: "Cabo",
        price: { toString: () => "10.00" },
        quantity: 0,
        minStock: 2,
        unit: "UN",
        category: null,
      },
      {
        id: "product-3",
        sku: "SKU-3",
        name: "Adaptador",
        price: { toString: () => "5.00" },
        quantity: 1,
        minStock: 4,
        unit: "UN",
        category: null,
      },
    ]);

    const report = await generateReport({ type: "INVENTORY_OVERVIEW" }, "user-1");

    expect(mocks.prisma.$transaction).toHaveBeenCalledOnce();
    expect(mocks.prisma.$transaction.mock.calls[0]?.[1]).toEqual({ isolationLevel: "RepeatableRead" });
    expect(mocks.tx.report.create).toHaveBeenCalledOnce();
    expect(report.type).toBe("INVENTORY_OVERVIEW");
    const createArgs = mocks.tx.report.create.mock.calls[0]?.[0] as { data: { details: { summary: Record<string, number> } } };
    expect(createArgs.data.details.summary).toMatchObject({
      totalProducts: 3, totalUnits: 13, lowStockProducts: 1, outOfStockProducts: 1,
    });
    expect(report._count.movements).toBe(0);
    expect(report).not.toHaveProperty("details");
  });

  it("generates movement history and persists links to the selected movements", async () => {
    mocks.tx.stockMovement.count.mockResolvedValue(1);
    mocks.tx.stockMovement.groupBy.mockResolvedValue([
      { type: "ENTRY", _sum: { quantity: 8 }, _count: { _all: 1 } },
    ]);
    mocks.tx.stockMovement.findMany.mockResolvedValue([
      {
        id: "movement-1",
        type: "ENTRY",
        quantity: 8,
        createdAt: new Date("2026-11-20T10:00:00.000Z"),
        product: { id: "product-1", sku: "SKU-1", name: "Monitor", unit: "UN" },
        supplier: { id: "supplier-1", name: "Fornecedor" },
        performedBy: { id: "user-1", name: "Gabriel" },
        recipient: null,
        unitCost: { toString: () => "95.00" },
      },
    ]);

    const report = await generateReport({
      type: "MOVEMENT_HISTORY",
      dateFrom: "2026-11-01",
      dateTo: "2026-11-27",
      timeZone: "America/Sao_Paulo",
      movementType: "ENTRY",
    }, "user-1");

    const createArgs = mocks.tx.report.create.mock.calls[0]?.[0] as {
      data: { movements: { createMany: { data: Array<{ movementId: string }> } } };
    };
    expect(createArgs.data.movements.createMany.data).toEqual([{ movementId: "movement-1" }]);
    const createDetails = mocks.tx.report.create.mock.calls[0]?.[0] as { data: { details: { summary: Record<string, number | boolean>; movements: Array<{ id: string; product: { sku: string }; supplier: string | null }> } } };
    expect(createDetails.data.details).toMatchObject({
      filters: { dateFrom: "2026-11-01", dateTo: "2026-11-27", timeZone: "America/Sao_Paulo" },
      summary: { totalMovements: 1, entries: 1, exits: 0, unitsReceived: 8, unitsWithdrawn: 0 },
      movements: [{ id: "movement-1", product: { sku: "SKU-1" }, supplier: "Fornecedor" }],
    });
    const where = mocks.tx.stockMovement.findMany.mock.calls[0]?.[0]?.where as { createdAt: { gte: Date; lte: Date } };
    expect(where.createdAt.gte.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(where.createdAt.lte.toISOString()).toBe("2026-11-28T02:59:59.999Z");
    expect(report._count.movements).toBe(1);
    expect(report).not.toHaveProperty("details");
  });

  it("uses the default movement period and marks results truncated when more than 1,000 exist", async () => {
    mocks.tx.stockMovement.count.mockResolvedValue(1001);
    mocks.tx.stockMovement.groupBy.mockResolvedValue([
      { type: "EXIT", _sum: { quantity: 2002 }, _count: { _all: 1001 } },
    ]);
    mocks.tx.stockMovement.findMany.mockResolvedValue([
      {
        id: "movement-2",
        type: "EXIT",
        quantity: 2,
        createdAt: new Date("2026-11-26T10:00:00.000Z"),
        product: { id: "product-1", sku: "SKU-1", name: "Monitor", unit: "UN" },
        supplier: null,
        performedBy: null,
        recipient: "Sala A",
        unitCost: null,
      },
    ]);

    const report = await generateReport({ type: "MOVEMENT_HISTORY" }, "user-1");

    const createDetails = mocks.tx.report.create.mock.calls[0]?.[0] as { data: { details: { summary: Record<string, number | boolean>; filters: { productId: string | null; movementType: string | null } } } };
    expect(createDetails.data.details).toMatchObject({
      summary: {
        totalMovements: 1001,
        includedMovements: 1,
        exits: 1001,
        unitsWithdrawn: 2002,
        truncated: true,
      },
      filters: { productId: null, movementType: null },
    });
    expect(mocks.tx.stockMovement.findMany).toHaveBeenCalledWith(expect.objectContaining({
      take: 1000,
      where: expect.objectContaining({ createdAt: expect.any(Object) }),
    }));
  });

  it("generates a low-stock report and includes out-of-stock products separately", async () => {
    mocks.tx.product.findMany
      .mockResolvedValueOnce([
        {
          id: "product-low",
          sku: "SKU-LOW",
          name: "Low item",
          quantity: 2,
          minStock: 5,
          unit: "UN",
          category: { id: "category-1", name: "Peças" },
        },
      ])
      .mockResolvedValueOnce([
        { id: "product-empty", sku: "SKU-EMPTY", name: "Empty item", minStock: 2, unit: "UN" },
      ]);

    const report = await generateReport({ type: "LOW_STOCK" }, "user-1");

    const createDetails = mocks.tx.report.create.mock.calls[0]?.[0] as { data: { details: { summary: Record<string, number>; products: Array<{ id: string; quantity: number }>; outOfStockProducts: Array<{ id: string }> } } };
    expect(createDetails.data.details).toMatchObject({
      summary: { lowStockProducts: 1, outOfStockProducts: 1 },
      products: [{ id: "product-low", quantity: 2 }],
      outOfStockProducts: [{ id: "product-empty" }],
    });
    expect(report).not.toHaveProperty("details");
  });

  it("lists lightweight report metadata and loads a full saved snapshot on demand", async () => {
    mocks.prisma.report.findMany.mockResolvedValue([{ id: "report-1", type: "INVENTORY_OVERVIEW" }]);
    mocks.prisma.report.findUnique.mockResolvedValue({ id: "report-1", details: { summary: {} } });

    await expect(listReports()).resolves.toEqual([{ id: "report-1", type: "INVENTORY_OVERVIEW" }]);
    await expect(getReportById("report-1")).resolves.toMatchObject({ id: "report-1" });
    expect(mocks.prisma.report.findMany).toHaveBeenCalledWith(expect.objectContaining({
      take: 50,
      select: expect.objectContaining({
        id: true,
        type: true,
        generatedAt: true,
        generatedBy: expect.any(Object),
        _count: expect.any(Object),
      }),
    }));
    expect(mocks.prisma.report.findMany.mock.calls[0]?.[0]).not.toHaveProperty("include");
    expect(mocks.prisma.report.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "report-1" } }));
  });

  it("returns a not-found error for an unknown saved report", async () => {
    mocks.prisma.report.findUnique.mockResolvedValue(null);
    await expect(getReportById("missing")).rejects.toMatchObject({
      code: "NOT_FOUND",
      message: "Report not found.",
    });
  });
});
