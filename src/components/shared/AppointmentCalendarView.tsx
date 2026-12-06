"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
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
import { formatClinicDate, formatClinicTime, getDateYmdInTimeZone } from "@/lib/date-time/yangon";
import type { AppointmentStatus, LocaleCode } from "@/types/database";
import { pickLocalizedText, type EnrichedAppointment } from "@/types/domain";

interface AppointmentCalendarViewProps {
  appointments: EnrichedAppointment[];
  timeZone: string;
  showDoctorColumn?: boolean;
  showPatientColumn?: boolean;
  renderActions?: (appointment: EnrichedAppointment) => React.ReactNode;
}

export function AppointmentCalendarView({
  appointments,
  timeZone,
  showDoctorColumn = true,
  showPatientColumn = true,
  renderActions,
}: AppointmentCalendarViewProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();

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

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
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

      {filtered.length === 0 ? (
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
