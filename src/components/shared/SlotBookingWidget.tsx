"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Calendar, CheckCircle2, Clock, Sun, Sunset } from "lucide-react";
import { PrintableAppointmentSlip } from "@/components/shared/PrintableAppointmentSlip";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { bookPatientAppointmentAction } from "@/features/appointments/actions";
import {
  addDaysToYmd,
  getDayOfWeekFromYmd,
  getTodayYmdInTimeZone,
} from "@/lib/date-time/yangon";
import { Link } from "@/i18n/navigation";
import type { AppointmentRow, LocaleCode } from "@/types/database";
import { pickLocalizedText, type AppointmentSlot, type PublicDoctor } from "@/types/domain";

interface SlotBookingWidgetProps {
  doctors: PublicDoctor[];
  initialDoctorId?: string;
  timeZone: string;
  advanceDays: number;
}

export function SlotBookingWidget({
  doctors,
  initialDoctorId,
  timeZone,
  advanceDays,
}: SlotBookingWidgetProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const { showToast } = useToast();

  const todayYmd = getTodayYmdInTimeZone(new Date(), timeZone);
  const maxDateYmd = addDaysToYmd(todayYmd, advanceDays);

  const [doctorId, setDoctorId] = useState(initialDoctorId || doctors[0]?.id || "");
  const [dateYmd, setDateYmd] = useState(todayYmd);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [selectedSlotIso, setSelectedSlotIso] = useState("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedAppt, setConfirmedAppt] = useState<AppointmentRow | null>(null);
  const [isBooking, startBooking] = useTransition();

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === doctorId) ?? null,
    [doctors, doctorId]
  );

  const quickDates = useMemo(() => {
    const count = Math.min(14, Math.max(1, advanceDays + 1));
    const activeDows = new Set(
      (selectedDoctor?.schedules ?? []).filter((s) => s.is_active).map((s) => s.day_of_week)
    );
    const hasScheduleData = (selectedDoctor?.schedules ?? []).length > 0;
    return Array.from({ length: count }).map((_, idx) => {
      const ymd = addDaysToYmd(todayYmd, idx);
      const dow = getDayOfWeekFromYmd(ymd);
      const dayNumber = ymd.slice(8, 10);
      const monthNumber = ymd.slice(5, 7);
      return {
        ymd,
        dow,
        dayNumber,
        monthNumber,
        isWorking: hasScheduleData ? activeDows.has(dow) : true,
      };
    });
  }, [advanceDays, selectedDoctor, todayYmd]);

  const morningSlots = useMemo(
    () => slots.filter((slot) => slot.startTimeLocal < "12:00"),
    [slots]
  );
  const afternoonSlots = useMemo(
    () => slots.filter((slot) => slot.startTimeLocal >= "12:00"),
    [slots]
  );

  const currentQueryKey = doctorId && dateYmd ? `${doctorId}:${dateYmd}` : "";
  const loadingSlots = Boolean(currentQueryKey) && loadedKey !== currentQueryKey;

  const refreshSlots = useCallback(async (docId: string, ymd: string) => {
    if (!docId || !ymd) return;
    const key = `${docId}:${ymd}`;
    const res = await fetch(
      `/api/slots?doctorId=${encodeURIComponent(docId)}&date=${encodeURIComponent(ymd)}`,
      { cache: "no-store" }
    );
    const json = res.ok ? ((await res.json()) as { slots?: AppointmentSlot[] }) : { slots: [] };
    setSlots(json.slots ?? []);
    setSelectedSlotIso("");
    setLoadedKey(key);
  }, []);

  useEffect(() => {
    if (!doctorId || !dateYmd) return;
    let active = true;
    const key = `${doctorId}:${dateYmd}`;

    fetch(
      `/api/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(dateYmd)}`,
      { cache: "no-store" }
    )
      .then((res) => (res.ok ? (res.json() as Promise<{ slots?: AppointmentSlot[] }>) : { slots: [] }))
      .then((json) => {
        if (!active) return;
        setSlots(json.slots ?? []);
        setSelectedSlotIso("");
        setLoadedKey(key);
      })
      .catch(() => {
        if (!active) return;
        setSlots([]);
        setLoadedKey(key);
      });

    return () => {
      active = false;
    };
  }, [doctorId, dateYmd]);

  function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSlotIso || !doctorId) return;
    setErrorMsg(null);

    startBooking(async () => {
      const result = await bookPatientAppointmentAction({
        doctorId,
        startsAtIso: selectedSlotIso,
        reason,
      });

      if (!result.ok || !result.data) {
        const key = result.errorMessage ?? "common.unexpectedError";
        const msg = t.has(key) ? t(key) : key;
        setErrorMsg(msg);
        showToast(msg, "error");
        await refreshSlots(doctorId, dateYmd);
        return;
      }

      setConfirmedAppt(result.data);
      setReason("");
      showToast(t("booking.bookingConfirmedTitle"), "success");
      await refreshSlots(doctorId, dateYmd);
    });
  }

  function renderSlotButtons(items: AppointmentSlot[]) {
    return (
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {items.map((slot) => {
          const selected = selectedSlotIso === slot.startsAtIso;
          return (
            <button
              key={slot.startsAtIso}
              type="button"
              onClick={() => setSelectedSlotIso(slot.startsAtIso)}
              data-testid={`slot-${slot.startTimeLocal}`}
              aria-pressed={selected}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                selected
                  ? "border-[#159A91] bg-[#159A91] text-white shadow-xs"
                  : "border-slate-200 bg-white text-[#17324D] hover:border-[#159A91] hover:bg-[#159A91]/5"
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{slot.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  if (confirmedAppt) {
    return (
      <div className="space-y-4" data-testid="booking-confirmation-card">
        <div className="no-print flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-900">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D]" aria-hidden="true" />
          <span className="font-semibold">{t("booking.bookingConfirmedTitle")}</span>
        </div>

        <PrintableAppointmentSlip
          bookingReference={confirmedAppt.booking_reference}
          startsAt={confirmedAppt.starts_at}
          endsAt={confirmedAppt.ends_at}
          status={confirmedAppt.status}
          timeZone={timeZone}
          doctorName={selectedDoctor?.full_name}
          specialtyName={
            selectedDoctor
              ? pickLocalizedText(
                  locale,
                  selectedDoctor.specialty.name_en,
                  selectedDoctor.specialty.name_my
                )
              : undefined
          }
        />

        <div className="no-print flex flex-wrap gap-3">
          <Button asChild variant="teal">
            <Link href="/patient/appointments">{t("nav.patient.upcoming")}</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => setConfirmedAppt(null)}
          >
            {t("nav.patient.book")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleConfirmBooking} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{t("booking.availableSlotsTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="booking-doctor">{t("booking.selectDoctor")}</Label>
              <Select
                id="booking-doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                data-testid="booking-doctor-select"
              >
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.full_name} —{" "}
                    {pickLocalizedText(locale, doc.specialty.name_en, doc.specialty.name_my)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="booking-date">{t("booking.selectDate")}</Label>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]"
                  aria-hidden="true"
                />
                <Input
                  id="booking-date"
                  type="date"
                  min={todayYmd}
                  max={maxDateYmd}
                  value={dateYmd}
                  onChange={(e) => setDateYmd(e.target.value)}
                  className="pl-9"
                  data-testid="booking-date-input"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t("booking.quickDatesLabel")}</Label>
            <div
              className="flex gap-2 overflow-x-auto pb-1"
              data-testid="quick-date-strip"
            >
              {quickDates.map((d) => {
                const isSelected = d.ymd === dateYmd;
                return (
                  <button
                    key={d.ymd}
                    type="button"
                    onClick={() => setDateYmd(d.ymd)}
                    aria-pressed={isSelected}
                    className={`flex min-w-[74px] shrink-0 flex-col items-center rounded-xl border px-2.5 py-2 text-center transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#17324D] bg-[#17324D] text-white shadow-xs"
                        : d.isWorking
                          ? "border-slate-200 bg-white text-[#17324D] hover:border-[#159A91] hover:bg-[#159A91]/5"
                          : "border-slate-200/80 bg-slate-50 text-slate-400 hover:border-slate-300"
                    }`}
                  >
                    <span className="text-[11px] font-medium opacity-80">
                      {t(`days.${d.dow}`).slice(0, locale === "my" ? 6 : 3)}
                    </span>
                    <span className="mt-0.5 text-base font-bold leading-tight">
                      {d.dayNumber}
                    </span>
                    <span className="text-[10px] opacity-75">
                      {d.isWorking ? `${d.monthNumber}/${d.dayNumber}` : t("booking.dayOffShort")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>{t("booking.selectSlotPrompt")}</Label>
              <span className="text-xs text-[#64748B]">{timeZone}</span>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-10 w-full" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center text-sm text-[#64748B]">
                {t("booking.noSlotsForDate")}
              </div>
            ) : (
              <div
                data-testid="slots-grid"
                data-loaded-date={loadedKey.split(":")[1] ?? ""}
                className="space-y-4"
              >
                {morningSlots.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      <Sun className="h-3.5 w-3.5 text-[#C7A45D]" aria-hidden="true" />
                      <span>{t("booking.morningSlots")}</span>
                    </div>
                    {renderSlotButtons(morningSlots)}
                  </div>
                )}

                {afternoonSlots.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                      <Sunset className="h-3.5 w-3.5 text-[#159A91]" aria-hidden="true" />
                      <span>{t("booking.afternoonSlots")}</span>
                    </div>
                    {renderSlotButtons(afternoonSlots)}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="booking-reason">{t("booking.reasonLabel")}</Label>
            <Textarea
              id="booking-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("booking.reasonPlaceholder")}
              maxLength={500}
            />
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
              data-testid="booking-error-alert"
            >
              {errorMsg}
            </div>
          )}

          <div className="flex justify-end">
            <Button
              type="submit"
              variant="teal"
              size="lg"
              disabled={!selectedSlotIso || isBooking}
              data-testid="confirm-booking-button"
            >
              {isBooking ? t("booking.bookingInProgress") : t("booking.confirmBookingButton")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
