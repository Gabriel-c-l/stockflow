-- Enforce non-negative current stock and minimum stock at database level.
-- Existing records must pass 00_preflight_stock_checks.sql before deployment.

ALTER TABLE "Product"
    ADD CONSTRAINT "Product_quantity_nonnegative_check"
    CHECK ("quantity" >= 0);

ALTER TABLE "Product"
    ADD CONSTRAINT "Product_minStock_nonnegative_check"
    CHECK ("minStock" >= 0);
