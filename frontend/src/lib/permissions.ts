import type { UserRole } from "./types";

/** Reports are available only to the administrator and inventory manager. */
export const canAccessReports = (role: UserRole): boolean =>
  role === "ADMIN" || role === "MANAGER";

/** User administration is reserved for the administrator. */
export const canManageUsers = (role: UserRole): boolean => role === "ADMIN";

/** Catalog maintenance is available to administrators and managers. */
export const canManageCatalog = (role: UserRole): boolean =>
  role === "ADMIN" || role === "MANAGER";
