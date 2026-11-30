import { z } from "zod";

export const reportTypeSchema = z.enum([
  "INVENTORY_OVERVIEW",
  "MOVEMENT_HISTORY",
  "LOW_STOCK",
]);

const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD.");

export const createReportSchema = z.object({
  type: reportTypeSchema,
  dateFrom: dateOnlySchema.optional(),
  dateTo: dateOnlySchema.optional(),
  timeZone: z.string().min(1).max(100).optional(),
  productId: z.string().uuid("Product ID must be a valid UUID.").optional(),
  movementType: z.enum(["ENTRY", "EXIT"]).optional(),
}).strict().superRefine((value, context) => {
  for (const field of ["dateFrom", "dateTo"] as const) {
    const date = value[field];
    if (!date) continue;
    const parsed = new Date(`${date}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
      context.addIssue({ code: "custom", message: "Date is invalid.", path: [field] });
    }
  }

  if (value.timeZone) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: value.timeZone });
    } catch {
      context.addIssue({
        code: "custom",
        message: "Time zone must be a valid IANA time zone.",
        path: ["timeZone"],
      });
    }
  }

  if (value.dateFrom && value.dateTo && value.dateFrom > value.dateTo) {
    context.addIssue({
      code: "custom",
      message: "Start date must be before or equal to end date.",
      path: ["dateFrom"],
    });
  }

  if (value.type !== "MOVEMENT_HISTORY" && (value.dateFrom || value.dateTo || value.timeZone || value.productId || value.movementType)) {
    context.addIssue({
      code: "custom",
      message: "Filters are only supported for movement history reports.",
      path: ["type"],
    });
  }
});

export const reportIdSchema = z.string().uuid("Report ID must be a valid UUID.");
export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ReportTypeValue = z.infer<typeof reportTypeSchema>;
