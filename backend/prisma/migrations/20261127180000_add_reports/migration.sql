-- Persist generated inventory reports and link reports to the movements they summarize.
CREATE TYPE "ReportType" AS ENUM ('INVENTORY_OVERVIEW', 'MOVEMENT_HISTORY', 'LOW_STOCK');

CREATE TABLE "Report" (
    "id" UUID NOT NULL,
    "type" "ReportType" NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "details" JSONB NOT NULL,
    "generatedById" UUID,
    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ReportStockMovement" (
    "reportId" UUID NOT NULL,
    "movementId" UUID NOT NULL,
    CONSTRAINT "ReportStockMovement_pkey" PRIMARY KEY ("reportId", "movementId")
);

CREATE INDEX "Report_type_generatedAt_idx" ON "Report"("type", "generatedAt");
CREATE INDEX "Report_generatedById_idx" ON "Report"("generatedById");
CREATE INDEX "ReportStockMovement_movementId_idx" ON "ReportStockMovement"("movementId");

ALTER TABLE "Report"
    ADD CONSTRAINT "Report_generatedById_fkey"
    FOREIGN KEY ("generatedById") REFERENCES "User"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ReportStockMovement"
    ADD CONSTRAINT "ReportStockMovement_reportId_fkey"
    FOREIGN KEY ("reportId") REFERENCES "Report"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ReportStockMovement"
    ADD CONSTRAINT "ReportStockMovement_movementId_fkey"
    FOREIGN KEY ("movementId") REFERENCES "StockMovement"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
