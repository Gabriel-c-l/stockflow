import { describe, expect, it } from "vitest";
import { canAccessReports, canManageCatalog, canManageUsers } from "../src/lib/permissions";

describe("StockFlow role permissions", () => {
  it("allows reports only for ADMIN and MANAGER", () => {
    expect(canAccessReports("ADMIN")).toBe(true);
    expect(canAccessReports("MANAGER")).toBe(true);
    expect(canAccessReports("OPERATOR")).toBe(false);
  });

  it("reserves user administration for ADMIN", () => {
    expect(canManageUsers("ADMIN")).toBe(true);
    expect(canManageUsers("MANAGER")).toBe(false);
    expect(canManageUsers("OPERATOR")).toBe(false);
  });

  it("allows catalog maintenance for ADMIN and MANAGER", () => {
    expect(canManageCatalog("ADMIN")).toBe(true);
    expect(canManageCatalog("MANAGER")).toBe(true);
    expect(canManageCatalog("OPERATOR")).toBe(false);
  });
});
