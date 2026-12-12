"use client";

import { Printer } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { RoyalCareLogo } from "@/components/shared/RoyalCareLogo";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatClinicDate, formatClinicTime } from "@/lib/date-time/yangon";
import type { AppointmentStatus, LocaleCode } from "@/types/database";

interface PrintableAppointmentSlipProps {
  bookingReference: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  timeZone: string;
  doctorName?: string;
  specialtyName?: string;
  patientName?: string;
  patientReference?: string;
  clinicAddress?: string;
  clinicPhone?: string;
}

export function PrintableAppointmentSlip({
  bookingReference,
  startsAt,
  endsAt,
  status,
  timeZone,
  doctorName,
  specialtyName,
  patientName,
  patientReference,
  clinicAddress,
  clinicPhone,
}: PrintableAppointmentSlipProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();

  return (
    <Card className="print-slip-card border-slate-200 bg-white">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="space-y-1">
          <RoyalCareLogo compact subtitle={t("booking.appointmentSlipTitle")} />
        </div>
        <div className="flex items-center gap-2.5">
          <StatusBadge status={status} />
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="no-print"
            data-testid="print-appointment-slip-btn"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>{t("booking.printSlipButton")}</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4 pt-5 text-sm">
        <div className="grid gap-4 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-[#64748B]">
              {t("booking.bookingReferenceLabel")}
            </p>
            <p className="mt-1 font-mono text-base font-bold text-[#17324D]">
              {bookingReference}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#64748B]">{t("booking.selectDate")}</p>
            <p className="mt-1 font-semibold text-[#17324D]">
              {formatClinicDate(startsAt, locale, timeZone)}
            </p>
            <p className="text-xs text-[#159A91] font-medium">
              {formatClinicTime(startsAt, locale, timeZone)} –{" "}
              {formatClinicTime(endsAt, locale, timeZone)} ({timeZone})
            </p>
          </div>
          {doctorName && (
            <div>
              <p className="text-xs font-medium text-[#64748B]">{t("roles.doctor")}</p>
              <p className="mt-1 font-semibold text-[#17324D]">{doctorName}</p>
              {specialtyName && <p className="text-xs text-[#64748B]">{specialtyName}</p>}
            </div>
          )}
          {patientName && (
            <div>
              <p className="text-xs font-medium text-[#64748B]">{t("roles.patient")}</p>
              <p className="mt-1 font-semibold text-[#17324D]">{patientName}</p>
              {patientReference && (
                <p className="font-mono text-xs text-[#64748B]">{patientReference}</p>
              )}
            </div>
          )}
          {clinicAddress && (
            <div className="sm:col-span-2">
              <p className="text-xs font-medium text-[#64748B]">{t("public.addressLabel")}</p>
              <p className="mt-1 text-xs text-[#17324D]">
                {clinicAddress}
                {clinicPhone ? ` · ${clinicPhone}` : ""}
              </p>
            </div>
          )}
        </div>
        <p className="text-xs leading-relaxed text-[#64748B]">
          {t("booking.appointmentSlipNote")}
        </p>
      </CardContent>
    </Card>
  );
}
