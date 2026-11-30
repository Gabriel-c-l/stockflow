import { Prisma } from "../generated/prisma/client";
import { prisma } from "../config/database";
import type { CreateReportInput, ReportTypeValue } from "../types/report";

// Return report metadata first; the full JSONB snapshot is fetched on the detail route.
const reportListSelect = {
  id: true,
  type: true,
  generatedAt: true,
  generatedBy: { select: { id: true, name: true } },
  _count: { select: { movements: true } },
} satisfies Prisma.ReportSelect;

const reportDetailInclude = {
  generatedBy: { select: { id: true, name: true } },
  _count: { select: { movements: true } },
} satisfies Prisma.ReportInclude;

const requiredPart = (
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): string => {
  const value = parts.find((part) => part.type === type)?.value;
  if (value === undefined) {
    throw new Error(`Unable to read ${type} from the formatted date.`);
  }
  return value;
};

const requiredNumericPart = (
  parts: Intl.DateTimeFormatPart[],
  type: Intl.DateTimeFormatPartTypes,
): number => {
  const value = Number(requiredPart(parts, type));
  if (!Number.isFinite(value)) {
    throw new Error(`The formatted ${type} is not a valid number.`);
  }
  return value;
};

const dateInTimeZone = (value: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);

  const year = requiredPart(parts, "year");
  const month = requiredPart(parts, "month").padStart(2, "0");
  const day = requiredPart(parts, "day").padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const dateOnly = (value: Date): string => value.toISOString().slice(0, 10);

const addCalendarDays = (value: string, days: number): string => {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return dateOnly(date);
};

/** Convert local wall-clock midnight in an IANA time zone to its UTC instant. */
const startOfZonedDate = (value: string, timeZone: string): Date => {
  // The schema validates YYYY-MM-DD, but keep the service safe when called directly.
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const yearText = dateMatch?.[1];
  const monthText = dateMatch?.[2];
  const dayText = dateMatch?.[3];
  if (yearText === undefined || monthText === undefined || dayText === undefined) {
    throw new Error("Report dates must use the YYYY-MM-DD format.");
  }

  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const parsedDate = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== value ||
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() + 1 !== month ||
    parsedDate.getUTCDate() !== day
  ) {
    throw new Error("Report date is invalid.");
  }

  // Parsing an ISO UTC date avoids Date.UTC's special handling of years 0–99.
  const targetUtc = parsedDate.getTime();
  let candidate = targetUtc;
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  // Recalculate the offset a few times so dates near a DST transition converge.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = formatter.formatToParts(new Date(candidate));
    const representedUtc = Date.UTC(
      requiredNumericPart(parts, "year"),
      requiredNumericPart(parts, "month") - 1,
      requiredNumericPart(parts, "day"),
      requiredNumericPart(parts, "hour"),
      requiredNumericPart(parts, "minute"),
      requiredNumericPart(parts, "second"),
    );
    const adjustment = targetUtc - representedUtc;
    candidate += adjustment;
    if (adjustment === 0) break;
  }

  return new Date(candidate);
};

const dateRange = (input: CreateReportInput) => {
  const timeZone = input.timeZone ?? "UTC";
  const now = new Date();
  const today = dateInTimeZone(now, timeZone);
  const from = input.dateFrom ?? addCalendarDays(today, -29);
  const to = input.dateTo ?? today;
  const start = startOfZonedDate(from, timeZone);
  const end = new Date(startOfZonedDate(addCalendarDays(to, 1), timeZone).getTime() - 1);
  return { from, to, timeZone, start, end };
};

export class ReportServiceError extends Error {
  constructor(public readonly code: "NOT_FOUND", message: string) {
    super(message);
    this.name = "ReportServiceError";
  }
}

type BuiltReport = {
  details: Prisma.InputJsonValue;
  movementIds: string[];
};

const buildInventoryOverview = async (tx: Prisma.TransactionClient): Promise<BuiltReport> => {
  const products = await tx.product.findMany({
    where: { isActive: true },
    include: { category: { select: { id: true, name: true } } },
    orderBy: [{ name: "asc" }],
  });

  const outOfStock = products.filter((product) => product.quantity === 0);
  const lowStock = products.filter((product) => product.quantity > 0 && product.quantity <= product.minStock);
  const totalUnits = products.reduce((sum, product) => sum + product.quantity, 0);

  return {
    movementIds: [],
    details: {
      summary: {
        totalProducts: products.length,
        totalUnits,
        lowStockProducts: lowStock.length,
        outOfStockProducts: outOfStock.length,
      },
      products: products.map((product) => ({
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category?.name ?? null,
        price: product.price.toString(),
        quantity: product.quantity,
        minStock: product.minStock,
        unit: product.unit,
        status: product.quantity === 0 ? "OUT_OF_STOCK" : product.quantity <= product.minStock ? "LOW_STOCK" : "NORMAL",
      })),
    },
  };
};

const buildLowStock = async (tx: Prisma.TransactionClient): Promise<BuiltReport> => {
  const products = await tx.product.findMany({
    where: { isActive: true, quantity: { gt: 0 }, },
    include: { category: { select: { id: true, name: true } } },
    orderBy: [{ quantity: "asc" }, { name: "asc" }],
  });
  const lowStock = products.filter((product) => product.quantity <= product.minStock);
  const outOfStock = await tx.product.findMany({
    where: { isActive: true, quantity: 0 },
    select: { id: true, sku: true, name: true, minStock: true, unit: true },
    orderBy: [{ name: "asc" }],
  });

  return {
    movementIds: [],
    details: {
      summary: {
        lowStockProducts: lowStock.length,
        outOfStockProducts: outOfStock.length,
      },
      products: lowStock.map((product) => ({
        id: product.id,
        sku: product.sku,
        name: product.name,
        category: product.category?.name ?? null,
        quantity: product.quantity,
        minStock: product.minStock,
        unit: product.unit,
      })),
      outOfStockProducts: outOfStock,
    },
  };
};

const buildMovementHistory = async (
  tx: Prisma.TransactionClient,
  input: CreateReportInput,
): Promise<BuiltReport> => {
  const range = dateRange(input);
  const where: Prisma.StockMovementWhereInput = {
    createdAt: { gte: range.start, lte: range.end },
    ...(input.productId ? { productId: input.productId } : {}),
    ...(input.movementType ? { type: input.movementType } : {}),
  };

  const [totalCount, movementAggregates, movements] = await Promise.all([
    tx.stockMovement.count({ where }),
    tx.stockMovement.groupBy({
      by: ["type"],
      where,
      _sum: { quantity: true },
      _count: { _all: true },
    }),
    tx.stockMovement.findMany({
      where,
      select: {
        id: true,
        type: true,
        quantity: true,
        createdAt: true,
        recipient: true,
        unitCost: true,
        product: { select: { id: true, sku: true, name: true, unit: true } },
        supplier: { select: { name: true } },
        performedBy: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }],
      take: 1000,
    }),
  ]);

  const entryAggregate = movementAggregates.find((movement) => movement.type === "ENTRY");
  const exitAggregate = movementAggregates.find((movement) => movement.type === "EXIT");

  return {
    movementIds: movements.map((movement) => movement.id),
    details: {
      filters: {
        dateFrom: range.from,
        dateTo: range.to,
        timeZone: range.timeZone,
        productId: input.productId ?? null,
        movementType: input.movementType ?? null,
      },
      summary: {
        totalMovements: totalCount,
        includedMovements: movements.length,
        entries: entryAggregate?._count._all ?? 0,
        exits: exitAggregate?._count._all ?? 0,
        unitsReceived: entryAggregate?._sum.quantity ?? 0,
        unitsWithdrawn: exitAggregate?._sum.quantity ?? 0,
        truncated: totalCount > movements.length,
      },
      movements: movements.map((movement) => ({
        id: movement.id,
        type: movement.type,
        quantity: movement.quantity,
        createdAt: movement.createdAt.toISOString(),
        product: movement.product,
        supplier: movement.supplier?.name ?? null,
        recipient: movement.recipient,
        performedBy: movement.performedBy?.name ?? null,
        unitCost: movement.unitCost?.toString() ?? null,
      })),
    },
  };
};

const buildReport = (tx: Prisma.TransactionClient, input: CreateReportInput) => {
  switch (input.type) {
    case "INVENTORY_OVERVIEW":
      return buildInventoryOverview(tx);
    case "LOW_STOCK":
      return buildLowStock(tx);
    case "MOVEMENT_HISTORY":
      return buildMovementHistory(tx, input);
  }
};

export const generateReport = async (
  input: CreateReportInput,
  generatedById: string,
) => prisma.$transaction(async (tx) => {
  const built = await buildReport(tx, input);
  return tx.report.create({
    data: {
      type: input.type as ReportTypeValue,
      generatedById,
      details: built.details,
      ...(built.movementIds.length > 0
        ? { movements: { createMany: { data: built.movementIds.map((movementId) => ({ movementId })) } } }
        : {}),
    },
    select: reportListSelect,
  });
}, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

export const listReports = () => prisma.report.findMany({
  orderBy: [{ generatedAt: "desc" }],
  take: 50,
  select: reportListSelect,
});

export const getReportById = async (id: string) => {
  const report = await prisma.report.findUnique({
    where: { id },
    include: reportDetailInclude,
  });
  if (!report) throw new ReportServiceError("NOT_FOUND", "Report not found.");
  return report;
};
