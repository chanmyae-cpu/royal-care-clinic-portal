import type { UserRole } from "@/types/database";
import type { RolePortalPrefix } from "@/types/domain";

export type Permission =
  | "patient:own_profile"
  | "patient:book_self"
  | "patient:cancel_self"
  | "doctor:own_appointments"
  | "doctor:own_schedule"
  | "doctor:own_time_off"
  | "doctor:update_assigned_status"
  | "staff:view_all_appointments"
  | "staff:create_booking"
  | "staff:walk_in"
  | "staff:check_in"
  | "staff:manage_status"
  | "staff:search_patients"
  | "admin:manage_doctors"
  | "admin:manage_staff"
  | "admin:manage_specialties"
  | "admin:manage_settings"
  | "admin:view_reports"
  | "admin:view_audit_logs"
  | "admin:manage_closures";

const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<Permission>> = {
  patient: new Set<Permission>([
    "patient:own_profile",
    "patient:book_self",
    "patient:cancel_self",
  ]),
  doctor: new Set<Permission>([
    "doctor:own_appointments",
    "doctor:own_schedule",
    "doctor:own_time_off",
    "doctor:update_assigned_status",
  ]),
  staff: new Set<Permission>([
    "staff:view_all_appointments",
    "staff:create_booking",
    "staff:walk_in",
    "staff:check_in",
    "staff:manage_status",
    "staff:search_patients",
  ]),
  admin: new Set<Permission>([
    "patient:own_profile",
    "doctor:own_appointments",
    "doctor:own_schedule",
    "doctor:own_time_off",
    "doctor:update_assigned_status",
    "staff:view_all_appointments",
    "staff:create_booking",
    "staff:walk_in",
    "staff:check_in",
    "staff:manage_status",
    "staff:search_patients",
    "admin:manage_doctors",
    "admin:manage_staff",
    "admin:manage_specialties",
    "admin:manage_settings",
    "admin:view_reports",
    "admin:view_audit_logs",
    "admin:manage_closures",
  ]),
};

export function hasPermission(role: UserRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function getDefaultPortalPath(role: UserRole): RolePortalPrefix {
  switch (role) {
    case "patient":
      return "/patient";
    case "doctor":
      return "/doctor";
    case "staff":
      return "/staff";
    case "admin":
      return "/admin";
  }
}

export function canAccessPortal(role: UserRole, pathnameWithoutLocale: string): boolean {
  if (pathnameWithoutLocale.startsWith("/patient")) return role === "patient";
  if (pathnameWithoutLocale.startsWith("/doctor")) return role === "doctor";
  if (pathnameWithoutLocale.startsWith("/staff")) return role === "staff" || role === "admin";
  if (pathnameWithoutLocale.startsWith("/admin")) return role === "admin";
  return true;
}
