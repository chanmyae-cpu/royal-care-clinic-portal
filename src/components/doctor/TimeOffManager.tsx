"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import {
  createScheduleExceptionAction,
  deleteScheduleExceptionAction,
} from "@/features/schedules/actions";
import { useRouter } from "@/i18n/navigation";
import type { ScheduleExceptionRow } from "@/types/database";

export function TimeOffManager({
  doctorId,
  exceptions,
  allowClinicClosure = false,
}: {
  doctorId: string | null;
  exceptions: ScheduleExceptionRow[];
  allowClinicClosure?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();

  const [exceptionDate, setExceptionDate] = useState("");
  const [exceptionType, setExceptionType] = useState<
    "time_off" | "holiday" | "clinic_closure"
  >(allowClinicClosure && !doctorId ? "clinic_closure" : "time_off");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [reason, setReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await createScheduleExceptionAction({
        doctorId: exceptionType === "clinic_closure" ? null : doctorId,
        exceptionDate,
        startTime,
        endTime,
        exceptionType,
        reason,
      });

      if (!res.ok) {
        const firstErr = Object.values(res.fieldErrors ?? {})[0] ?? res.errorMessage;
        setErrorMsg(firstErr && t.has(firstErr) ? t(firstErr) : t("common.unexpectedError"));
        return;
      }

      setExceptionDate("");
      setStartTime("");
      setEndTime("");
      setReason("");
      setFeedback(t("doctorPortal.timeOffSaved"));
      router.refresh();
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      await deleteScheduleExceptionAction(id);
      setFeedback(t("doctorPortal.timeOffDeleted"));
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {allowClinicClosure
              ? t("adminPortal.clinicClosureTitle")
              : t("doctorPortal.addTimeOffButton")}
          </CardTitle>
        </CardHeader>
        <form onSubmit={handleAdd}>
          <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.exceptionDateLabel")}</Label>
              <Input
                type="date"
                required
                value={exceptionDate}
                onChange={(e) => setExceptionDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.exceptionTypeLabel")}</Label>
              <Select
                value={exceptionType}
                onChange={(e) =>
                  setExceptionType(
                    e.target.value as "time_off" | "holiday" | "clinic_closure"
                  )
                }
              >
                {doctorId && (
                  <>
                    <option value="time_off">{t("doctorPortal.time_off")}</option>
                    <option value="holiday">{t("doctorPortal.holiday")}</option>
                  </>
                )}
                {allowClinicClosure && (
                  <option value="clinic_closure">{t("doctorPortal.clinic_closure")}</option>
                )}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.startTimeLabel")}</Label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("doctorPortal.endTimeLabel")}</Label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("booking.cancelReasonLabel")}</Label>
              <Input
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                {feedback && <p className="text-sm text-[#15803D]">{feedback}</p>}
                {errorMsg && <p className="text-sm text-[#B91C1C]">{errorMsg}</p>}
              </div>
              <Button type="submit" variant="teal" disabled={isPending}>
                {t("doctorPortal.addTimeOffButton")}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      {exceptions.length === 0 ? (
        <EmptyState title={t("common.noData")} />
      ) : (
        <div className="space-y-2.5">
          {exceptions.map((ex) => (
            <Card key={ex.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div>
                  <p className="text-sm font-semibold text-[#17324D]">
                    {ex.exception_date} · {t(`doctorPortal.${ex.exception_type}`)}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {ex.start_time && ex.end_time
                      ? `${ex.start_time.slice(0, 5)} – ${ex.end_time.slice(0, 5)} · `
                      : ""}
                    {ex.reason}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleDelete(ex.id)}
                >
                  <Trash2 className="h-4 w-4 text-[#B91C1C]" aria-hidden="true" />
                  <span>{t("common.delete")}</span>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
