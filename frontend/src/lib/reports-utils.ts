import type { ReportDetail, ReportProductSnapshot, ReportType } from "./types";

export function getReportProducts(report: ReportDetail): ReportProductSnapshot[] {
  const products = report.details.products ?? [];
  if (report.type !== "LOW_STOCK") return products;

  const outOfStock = (report.details.outOfStockProducts ?? []).map((product) => ({
    ...product,
    category: null,
    quantity: 0,
    status: "OUT_OF_STOCK" as const,
  }));

  return [...products, ...outOfStock];
}

/**
 * Prefix spreadsheet formula-leading text with an apostrophe before CSV quoting.
 * This protects values beginning with =, +, -, @, tab or carriage return,
 * including values preceded by whitespace. Numeric quantities are exported as
 * strings and are safe because the report schema only permits non-negative
 * quantities; treating all untrusted text conservatively is intentional.
 */
function safeCsvText(value: unknown): string {
  const text = value == null ? "" : String(value);
  return /^[\u0000-\u0020]*[=+@\-\t\r]/.test(text) ? `'${text}` : text;
}

function csvCell(value: unknown): string {
  return `"${safeCsvText(value).replace(/"/g, '""')}"`;
}

export function buildReportCsv(report: ReportDetail): string {
  const lines: string[][] = [];
  const details = report.details;

  if (report.type === "MOVEMENT_HISTORY") {
    lines.push(["Data", "Tipo", "SKU", "Produto", "Quantidade", "Unidade", "Fornecedor", "Destinatário", "Responsável"]);
    for (const movement of details.movements ?? []) {
      lines.push([
        movement.createdAt,
        movement.type === "ENTRY" ? "Entrada" : "Saída",
        movement.product.sku,
        movement.product.name,
        String(movement.quantity),
        movement.product.unit,
        movement.supplier ?? "",
        movement.recipient ?? "",
        movement.performedBy ?? "",
      ]);
    }
  } else if (report.type === "INVENTORY_OVERVIEW" || report.type === "LOW_STOCK") {
    lines.push(["SKU", "Produto", "Categoria", "Quantidade", "Estoque mínimo", "Unidade", "Status"]);
    for (const product of getReportProducts(report)) {
      lines.push([
        product.sku,
        product.name,
        product.category ?? "",
        String(product.quantity),
        String(product.minStock),
        product.unit,
        product.status ?? (product.quantity <= product.minStock ? "Estoque baixo" : "Normal"),
      ]);
    }
  } else {
    lines.push(["Indicador", "Valor"]);
    for (const [key, value] of Object.entries(details.summary)) {
      lines.push([key, String(value)]);
    }
  }

  return `\uFEFF${lines.map((line) => line.map(csvCell).join(";")).join("\r\n")}`;
}

export function isValidReportDateRange(dateFrom: string, dateTo: string): boolean {
  return dateFrom <= dateTo;
}

export function reportTypeLabel(type: ReportType): string {
  const labels: Record<ReportType, string> = {
    INVENTORY_OVERVIEW: "Posição atual do estoque",
    MOVEMENT_HISTORY: "Histórico de movimentações",
    LOW_STOCK: "Produtos com estoque baixo",
  };
  return labels[type];
}
