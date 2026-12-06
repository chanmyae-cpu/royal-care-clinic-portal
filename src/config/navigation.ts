import type { RoleNavItem } from "@/types/domain";
import type { UserRole } from "@/types/database";

export const PUBLIC_NAV_ITEMS = [
  { href: "/", labelKey: "nav.home" },
  { href: "/doctors", labelKey: "nav.doctors" },
  { href: "/specialties", labelKey: "nav.specialties" },
  { href: "/about", labelKey: "nav.about" },
  { href: "/contact", labelKey: "nav.contact" },
] as const;

export const ROLE_NAV_ITEMS: Record<UserRole, RoleNavItem[]> = {
  patient: [
    { href: "/patient", labelKey: "nav.patient.dashboard", icon: "layout-dashboard" },
    { href: "/patient/book", labelKey: "nav.patient.book", icon: "calendar-plus" },
    { href: "/patient/slots", labelKey: "nav.patient.slots", icon: "clock" },
    { href: "/patient/appointments", labelKey: "nav.patient.upcoming", icon: "calendar" },
    { href: "/patient/history", labelKey: "nav.patient.history", icon: "history" },
    { href: "/patient/notifications", labelKey: "nav.patient.notifications", icon: "bell" },
    { href: "/patient/profile", labelKey: "nav.patient.profile", icon: "user" },
    { href: "/patient/settings", labelKey: "nav.patient.settings", icon: "settings" },
  ],
  doctor: [
    { href: "/doctor", labelKey: "nav.doctor.dashboard", icon: "layout-dashboard" },
    { href: "/doctor/appointments", labelKey: "nav.doctor.appointments", icon: "calendar" },
    { href: "/doctor/calendar", labelKey: "nav.doctor.calendar", icon: "clock" },
    { href: "/doctor/availability", labelKey: "nav.doctor.availability", icon: "stethoscope" },
    { href: "/doctor/schedule", labelKey: "nav.doctor.schedule", icon: "calendar-plus" },
    { href: "/doctor/time-off", labelKey: "nav.doctor.timeOff", icon: "history" },
    { href: "/doctor/profile", labelKey: "nav.doctor.profile", icon: "user" },
    { href: "/doctor/settings", labelKey: "nav.doctor.settings", icon: "settings" },
  ],
  staff: [
    { href: "/staff", labelKey: "nav.staff.dashboard", icon: "layout-dashboard" },
    { href: "/staff/calendar", labelKey: "nav.staff.calendar", icon: "calendar" },
    { href: "/staff/appointments", labelKey: "nav.staff.appointments", icon: "clipboard-check" },
    { href: "/staff/check-in", labelKey: "nav.staff.checkIn", icon: "shield-check" },
    { href: "/staff/appointments/new", labelKey: "nav.staff.createAppointment", icon: "calendar-plus" },
    { href: "/staff/walk-in", labelKey: "nav.staff.walkIn", icon: "user-plus" },
    { href: "/staff/patients", labelKey: "nav.staff.patients", icon: "users" },
    { href: "/staff/manage", labelKey: "nav.staff.manage", icon: "settings" },
  ],
  admin: [
    { href: "/admin", labelKey: "nav.admin.dashboard", icon: "layout-dashboard" },
    { href: "/admin/doctors", labelKey: "nav.admin.doctors", icon: "stethoscope" },
    { href: "/admin/staff", labelKey: "nav.admin.staff", icon: "user-plus" },
    { href: "/admin/patients", labelKey: "nav.admin.patients", icon: "users" },
    { href: "/admin/specialties", labelKey: "nav.admin.specialties", icon: "building-2" },
    { href: "/admin/appointments", labelKey: "nav.admin.appointments", icon: "calendar" },
    { href: "/admin/schedules", labelKey: "nav.admin.schedules", icon: "clock" },
    { href: "/admin/reports", labelKey: "nav.admin.reports", icon: "bar-chart" },
    { href: "/admin/audit-logs", labelKey: "nav.admin.auditLogs", icon: "shield-check" },
    { href: "/admin/settings", labelKey: "nav.admin.settings", icon: "settings" },
    { href: "/admin/profile", labelKey: "nav.admin.profile", icon: "user" },
  ],
};
