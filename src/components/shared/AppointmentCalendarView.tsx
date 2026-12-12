"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, ChevronLeft, ChevronRight, Table2 } from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  addDaysToYmd,
  formatClinicDate,
  formatClinicTime,
  getDateYmdInTimeZone,
  getDayOfWeekFromYmd,
  getTodayYmdInTimeZone,
  zonedDateTimeToUtc,
} from "@/lib/date-time/yangon";
import type { AppointmentStatus, LocaleCode } from "@/types/database";
import { pickLocalizedText, type EnrichedAppointment } from "@/types/domain";

interface AppointmentCalendarViewProps {
  appointments: EnrichedAppointment[];
  timeZone: string;
  showDoctorColumn?: boolean;
  showPatientColumn?: boolean;
  renderActions?: (appointment: EnrichedAppointment) => React.ReactNode;
}

function getMondayOfWeekYmd(ymd: string): string {
  const dow = getDayOfWeekFromYmd(ymd);
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  return addDaysToYmd(ymd, diffToMonday);
}

const STATUS_BORDER: Record<AppointmentStatus, string> = {
  confirmed: "border-l-[#159A91]",
  completed: "border-l-[#15803D]",
  cancelled: "border-l-[#B91C1C]",
  no_show: "border-l-slate-400",
};

export function AppointmentCalendarView({
  appointments,
  timeZone,
  showDoctorColumn = true,
  showPatientColumn = true,
  renderActions,
}: AppointmentCalendarViewProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();

  const todayYmd = getTodayYmdInTimeZone(new Date(), timeZone);
  const [viewMode, setViewMode] = useState<"table" | "calendar">("table");
  const [weekStartYmd, setWeekStartYmd] = useState(() => getMondayOfWeekYmd(todayYmd));
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [specialtyFilter, setSpecialtyFilter] = useState<string>("");
  const [doctorFilter, setDoctorFilter] = useState<string>("");

  const specialtyOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const appt of appointments) {
      if (appt.doctor) {
        map.set(
          appt.doctor.specialty_name_en,
          pickLocalizedText(
            locale,
            appt.doctor.specialty_name_en,
            appt.doctor.specialty_name_my
          )
        );
      }
    }
    return Array.from(map.entries());
  }, [appointments, locale]);

  const doctorOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const appt of appointments) {
      if (appt.doctor) {
        map.set(appt.doctor.id, appt.doctor.full_name);
      }
    }
    return Array.from(map.entries());
  }, [appointments]);

  const filtered = useMemo(() => {
    return appointments.filter((appt) => {
      if (statusFilter && appt.status !== (statusFilter as AppointmentStatus)) return false;
      if (specialtyFilter && appt.doctor?.specialty_name_en !== specialtyFilter) return false;
      if (doctorFilter && appt.doctor_id !== doctorFilter) return false;
      if (dateFilter && getDateYmdInTimeZone(appt.starts_at, timeZone) !== dateFilter) {
        return false;
      }
      return true;
    });
  }, [appointments, dateFilter, doctorFilter, specialtyFilter, statusFilter, timeZone]);

  const weekDays = useMemo(() => {
    const byDate = new Map<string, EnrichedAppointment[]>();
    for (const appt of filtered) {
      const ymd = getDateYmdInTimeZone(appt.starts_at, timeZone);
      const list = byDate.get(ymd) ?? [];
      list.push(appt);
      byDate.set(ymd, list);
    }

    return Array.from({ length: 7 }).map((_, idx) => {
      const ymd = addDaysToYmd(weekStartYmd, idx);
      const dow = getDayOfWeekFromYmd(ymd);
      const items = (byDate.get(ymd) ?? []).sort((a, b) =>
        a.starts_at.localeCompare(b.starts_at)
      );
      return {
        ymd,
        dow,
        isToday: ymd === todayYmd,
        items,
      };
    });
  }, [filtered, timeZone, todayYmd, weekStartYmd]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-2xs"
          role="group"
        >
          <button
            type="button"
            onClick={() => setViewMode("table")}
            aria-pressed={viewMode === "table"}
            data-testid="calendar-view-table-btn"
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              viewMode === "table"
                ? "bg-[#17324D] text-white"
                : "text-[#64748B] hover:bg-slate-100 hover:text-[#17324D]"
            }`}
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("staffPortal.viewTable")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (dateFilter) {
                setWeekStartYmd(getMondayOfWeekYmd(dateFilter));
              }
              setViewMode("calendar");
            }}
            aria-pressed={viewMode === "calendar"}
            data-testid="calendar-view-grid-btn"
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
              viewMode === "calendar"
                ? "bg-[#17324D] text-white"
                : "text-[#64748B] hover:bg-slate-100 hover:text-[#17324D]"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("staffPortal.viewCalendar")}</span>
          </button>
        </div>

        {viewMode === "calendar" && (
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setWeekStartYmd((prev) => addDaysToYmd(prev, -7))}
              aria-label={t("staffPortal.previousWeek")}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setWeekStartYmd(getMondayOfWeekYmd(todayYmd))}
            >
              {t("staffPortal.todayButton")}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setWeekStartYmd((prev) => addDaysToYmd(prev, 7))}
              aria-label={t("staffPortal.nextWeek")}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            if (e.target.value) {
              setWeekStartYmd(getMondayOfWeekYmd(e.target.value));
            }
          }}
          aria-label={t("staffPortal.filterDate")}
        />
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label={t("staffPortal.filterStatus")}
        >
          <option value="">{t("staffPortal.allStatuses")}</option>
          <option value="confirmed">{t("statuses.confirmed")}</option>
          <option value="completed">{t("statuses.completed")}</option>
          <option value="cancelled">{t("statuses.cancelled")}</option>
          <option value="no_show">{t("statuses.no_show")}</option>
        </Select>
        {showDoctorColumn && (
          <Select
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            aria-label={t("staffPortal.filterSpecialty")}
          >
            <option value="">{t("public.allSpecialties")}</option>
            {specialtyOptions.map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        )}
        {showDoctorColumn && (
          <Select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            aria-label={t("staffPortal.filterDoctor")}
          >
            <option value="">{t("staffPortal.allDoctors")}</option>
            {doctorOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setDateFilter("");
            setStatusFilter("");
            setSpecialtyFilter("");
            setDoctorFilter("");
          }}
        >
          {t("common.resetFilters")}
        </Button>
      </div>

      {viewMode === "calendar" ? (
        <div
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-7"
          data-testid="weekly-calendar-grid"
        >
          {weekDays.map((day) => {
            const headerDate = zonedDateTimeToUtc(day.ymd, "12:00", timeZone);
            return (
              <div
                key={day.ymd}
                className={`flex min-h-[220px] flex-col rounded-xl border bg-white ${
                  day.isToday ? "border-[#159A91] ring-1 ring-[#159A91]/20" : "border-slate-200"
                }`}
              >
                <div
                  className={`flex items-center justify-between border-b px-3 py-2.5 ${
                    day.isToday ? "border-[#159A91]/20 bg-[#159A91]/5" : "border-slate-100 bg-slate-50/60"
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-[#17324D]">
                      {t(`days.${day.dow}`)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {formatClinicDate(headerDate, locale, timeZone)}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-[#17324D] shadow-2xs">
                    {day.items.length}
                  </span>
                </div>
                <div className="flex-1 space-y-2 p-2.5">
                  {day.items.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">—</p>
                  ) : (
                    day.items.map((appt) => (
                      <div
                        key={appt.id}
                        className={`space-y-1.5 rounded-lg border border-slate-200 border-l-4 bg-white p-2.5 text-xs shadow-2xs ${STATUS_BORDER[appt.status]}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-semibold text-[#17324D]">
                            {formatClinicTime(appt.starts_at, locale, timeZone)}
                          </span>
                          <StatusBadge status={appt.status} />
                        </div>
                        {showPatientColumn && appt.patient && (
                          <p className="truncate font-medium text-[#1E293B]">
                            {appt.patient.full_name}
                          </p>
                        )}
                        {showDoctorColumn && appt.doctor && (
                          <p className="truncate text-[#64748B]">{appt.doctor.full_name}</p>
                        )}
                        {renderActions && <div className="pt-1">{renderActions(appt)}</div>}
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title={t("common.noData")} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("booking.bookingReferenceLabel")}</TableHead>
              <TableHead>{t("booking.selectDate")}</TableHead>
              {showPatientColumn && <TableHead>{t("roles.patient")}</TableHead>}
              {showDoctorColumn && <TableHead>{t("roles.doctor")}</TableHead>}
              <TableHead>{t("staffPortal.filterStatus")}</TableHead>
              {renderActions && <TableHead className="text-right">{t("common.edit")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((appt) => (
              <TableRow key={appt.id}>
                <TableCell className="font-mono text-xs font-semibold text-[#17324D]">
                  {appt.booking_reference}
                </TableCell>
                <TableCell>
                  <div className="font-medium text-[#17324D]">
                    {formatClinicDate(appt.starts_at, locale, timeZone)}
                  </div>
                  <div className="text-xs text-[#64748B]">
                    {formatClinicTime(appt.starts_at, locale, timeZone)} –{" "}
                    {formatClinicTime(appt.ends_at, locale, timeZone)}
                  </div>
                </TableCell>
                {showPatientColumn && (
                  <TableCell>
                    <div className="font-medium">{appt.patient?.full_name ?? "—"}</div>
                    <div className="text-xs text-[#64748B]">
                      {appt.patient?.patient_reference}
                    </div>
                  </TableCell>
                )}
                {showDoctorColumn && (
                  <TableCell>
                    <div className="font-medium">{appt.doctor?.full_name ?? "—"}</div>
                    {appt.doctor && (
                      <div className="text-xs text-[#64748B]">
                        {pickLocalizedText(
                          locale,
                          appt.doctor.specialty_name_en,
                          appt.doctor.specialty_name_my
                        )}
                      </div>
                    )}
                  </TableCell>
                )}
                <TableCell>
                  <StatusBadge status={appt.status} />
                </TableCell>
                {renderActions && <TableCell className="text-right">{renderActions(appt)}</TableCell>}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
