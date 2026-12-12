"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, XCircle } from "lucide-react";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import {
  cancelAppointmentAction,
  rescheduleAppointmentAction,
} from "@/features/appointments/actions";
import { canPatientCancelAppointment } from "@/lib/date-time/slots";
import {
  addDaysToYmd,
  formatClinicDate,
  formatClinicTime,
  getTodayYmdInTimeZone,
} from "@/lib/date-time/yangon";
import { Link, useRouter } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import {
  pickLocalizedText,
  type AppointmentSlot,
  type EnrichedAppointment,
} from "@/types/domain";

interface PatientAppointmentActionsProps {
  appointment: EnrichedAppointment;
  timeZone: string;
  cancellationDeadlineHours: number;
  advanceDays: number;
}

export function PatientAppointmentCard({
  appointment,
  timeZone,
  cancellationDeadlineHours,
  advanceDays,
}: PatientAppointmentActionsProps) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();
  const { showToast } = useToast();

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [rescheduleOpen, setRescheduleOpen] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState(
    getTodayYmdInTimeZone(new Date(), timeZone)
  );
  const [rescheduleSlots, setRescheduleSlots] = useState<AppointmentSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedNewSlot, setSelectedNewSlot] = useState("");
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const eligibleToModify =
    appointment.status === "confirmed" &&
    canPatientCancelAppointment(appointment.starts_at, cancellationDeadlineHours);

  const todayYmd = getTodayYmdInTimeZone(new Date(), timeZone);
  const maxYmd = addDaysToYmd(todayYmd, advanceDays);

  async function fetchSlotsForDate(ymd: string) {
    setLoadingSlots(true);
    setSelectedNewSlot("");
    try {
      const res = await fetch(
        `/api/slots?doctorId=${encodeURIComponent(appointment.doctor_id)}&date=${encodeURIComponent(ymd)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const json = (await res.json()) as { slots?: AppointmentSlot[] };
        setRescheduleSlots(json.slots ?? []);
      }
    } finally {
      setLoadingSlots(false);
    }
  }

  async function handleConfirmCancel() {
    setFeedbackError(null);
    const res = await cancelAppointmentAction({
      appointmentId: appointment.id,
      cancellationReason: cancelReason.trim() || "Cancelled by patient",
    });
    if (!res.ok) {
      const key = res.errorMessage ?? "common.unexpectedError";
      const msg = t.has(key) ? t(key) : key;
      setFeedbackError(msg);
      showToast(msg, "error");
      return;
    }
    setCancelOpen(false);
    showToast(t("booking.cancelSuccess"), "success");
    startTransition(() => router.refresh());
  }

  async function handleConfirmReschedule() {
    if (!selectedNewSlot) return;
    setFeedbackError(null);
    const res = await rescheduleAppointmentAction({
      appointmentId: appointment.id,
      newStartsAtIso: selectedNewSlot,
      reason: appointment.reason ?? "",
    });
    if (!res.ok) {
      const key = res.errorMessage ?? "common.unexpectedError";
      const msg = t.has(key) ? t(key) : key;
      setFeedbackError(msg);
      showToast(msg, "error");
      await fetchSlotsForDate(rescheduleDate);
      return;
    }
    setRescheduleOpen(false);
    showToast(t("booking.rescheduleSuccess"), "success");
    startTransition(() => router.refresh());
  }

  return (
    <>
      <Card data-testid={`appointment-card-${appointment.booking_reference}`}>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2 pb-3">
          <div>
            <p className="font-mono text-xs font-semibold text-[#64748B]">
              {appointment.booking_reference}
            </p>
            <CardTitle className="mt-1 text-base">
              {appointment.doctor?.full_name ?? "Doctor"}
            </CardTitle>
            {appointment.doctor && (
              <p className="text-xs text-[#159A91]">
                {pickLocalizedText(
                  locale,
                  appointment.doctor.specialty_name_en,
                  appointment.doctor.specialty_name_my
                )}
              </p>
            )}
          </div>
          <StatusBadge status={appointment.status} />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <div>
              <p className="font-semibold text-[#17324D]">
                {formatClinicDate(appointment.starts_at, locale, timeZone)}
              </p>
              <p className="text-xs text-[#64748B]">
                {formatClinicTime(appointment.starts_at, locale, timeZone)} –{" "}
                {formatClinicTime(appointment.ends_at, locale, timeZone)} ({timeZone})
              </p>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link href={`/patient/appointments/${appointment.id}`}>
                {t("common.viewDetails")}
              </Link>
            </Button>
          </div>

          {appointment.status === "confirmed" && !eligibleToModify && (
            <p className="text-xs text-amber-700">{t("booking.cancellationPolicyPassed")}</p>
          )}

          {eligibleToModify && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFeedbackError(null);
                  setRescheduleOpen(true);
                  void fetchSlotsForDate(rescheduleDate);
                }}
                data-testid={`reschedule-btn-${appointment.booking_reference}`}
              >
                <CalendarClock className="h-4 w-4" aria-hidden="true" />
                <span>{t("booking.rescheduleButton")}</span>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => {
                  setFeedbackError(null);
                  setCancelOpen(true);
                }}
                data-testid={`cancel-btn-${appointment.booking_reference}`}
              >
                <XCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t("booking.cancelButton")}</span>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title={t("booking.cancelTitle")}
        description={t("booking.cancelConfirmPrompt")}
        confirmLabel={t("booking.cancelButton")}
        cancelLabel={t("common.close")}
        destructive
        onConfirm={handleConfirmCancel}
      >
        <div className="space-y-2">
          <Label htmlFor={`cancel-reason-${appointment.id}`}>
            {t("booking.cancelReasonLabel")}
          </Label>
          <Textarea
            id={`cancel-reason-${appointment.id}`}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder={t("booking.cancelReasonPlaceholder")}
            data-testid="cancel-reason-input"
          />
          {feedbackError && (
            <p className="text-xs font-medium text-[#B91C1C]">{feedbackError}</p>
          )}
        </div>
      </ConfirmDialog>

      <ConfirmDialog
        open={rescheduleOpen}
        onOpenChange={setRescheduleOpen}
        title={t("booking.rescheduleTitle")}
        description={t("booking.selectSlotPrompt")}
        confirmLabel={t("booking.rescheduleButton")}
        cancelLabel={t("common.close")}
        onConfirm={handleConfirmReschedule}
      >
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor={`reschedule-date-${appointment.id}`}>
              {t("booking.selectDate")}
            </Label>
            <Input
              id={`reschedule-date-${appointment.id}`}
              type="date"
              min={todayYmd}
              max={maxYmd}
              value={rescheduleDate}
              onChange={(e) => {
                setRescheduleDate(e.target.value);
                void fetchSlotsForDate(e.target.value);
              }}
            />
          </div>

          {loadingSlots ? (
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
              <Skeleton className="h-9" />
            </div>
          ) : rescheduleSlots.length === 0 ? (
            <p className="text-xs text-[#64748B]">{t("booking.noSlotsForDate")}</p>
          ) : (
            <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
              {rescheduleSlots.map((slot) => (
                <button
                  key={slot.startsAtIso}
                  type="button"
                  onClick={() => setSelectedNewSlot(slot.startsAtIso)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                    selectedNewSlot === slot.startsAtIso
                      ? "border-[#159A91] bg-[#159A91] text-white"
                      : "border-slate-200 bg-white text-[#17324D]"
                  }`}
                >
                  {slot.label}
                </button>
              ))}
            </div>
          )}

          {feedbackError && (
            <p className="text-xs font-medium text-[#B91C1C]">{feedbackError}</p>
          )}
        </div>
      </ConfirmDialog>
    </>
  );
}
