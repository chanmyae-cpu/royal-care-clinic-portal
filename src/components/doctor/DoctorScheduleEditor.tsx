"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  toggleDoctorAvailabilityAction,
  upsertDoctorScheduleAction,
} from "@/features/schedules/actions";
import { useRouter } from "@/i18n/navigation";
import type { DoctorScheduleRow } from "@/types/database";

interface DayDraft {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  breakStart: string;
  breakEnd: string;
  isActive: boolean;
}

export function DoctorScheduleEditor({
  doctorId,
  initialSchedules,
  initialIsAvailable,
}: {
  doctorId: string;
  initialSchedules: DoctorScheduleRow[];
  initialIsAvailable: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { showToast } = useToast();

  const [isAvailable, setIsAvailable] = useState(initialIsAvailable);
  const [days, setDays] = useState<DayDraft[]>(() =>
    [1, 2, 3, 4, 5, 6, 0].map((dow) => {
      const existing = initialSchedules.find((s) => s.day_of_week === dow);
      return {
        dayOfWeek: dow,
        startTime: existing ? existing.start_time.slice(0, 5) : "09:00",
        endTime: existing ? existing.end_time.slice(0, 5) : "17:00",
        breakStart: existing?.break_start ? existing.break_start.slice(0, 5) : "12:00",
        breakEnd: existing?.break_end ? existing.break_end.slice(0, 5) : "13:00",
        isActive: existing ? existing.is_active : dow >= 1 && dow <= 5,
      };
    })
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateDay(dow: number, patch: Partial<DayDraft>) {
    setDays((prev) =>
      prev.map((item) => (item.dayOfWeek === dow ? { ...item, ...patch } : item))
    );
  }

  function handleSaveDay(draft: DayDraft) {
    setStatusMsg(null);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await upsertDoctorScheduleAction({
        doctorId,
        dayOfWeek: draft.dayOfWeek,
        startTime: draft.startTime,
        endTime: draft.endTime,
        breakStart: draft.breakStart,
        breakEnd: draft.breakEnd,
        isActive: draft.isActive,
      });

      if (!res.ok) {
        const firstErr = Object.values(res.fieldErrors ?? {})[0] ?? res.errorMessage;
        const msg = firstErr && t.has(firstErr) ? t(firstErr) : t("common.unexpectedError");
        setErrorMsg(msg);
        showToast(msg, "error");
        return;
      }

      setStatusMsg(t("doctorPortal.scheduleSaved"));
      showToast(t("doctorPortal.scheduleSaved"), "success");
      router.refresh();
    });
  }

  function handleAvailabilityToggle() {
    const next = !isAvailable;
    setIsAvailable(next);
    startTransition(async () => {
      await toggleDoctorAvailabilityAction(doctorId, next);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
          <div>
            <CardTitle>{t("doctorPortal.availabilityTitle")}</CardTitle>
            <p className="mt-1 text-sm text-[#64748B]">
              {t("doctorPortal.availabilityToggleLabel")}
            </p>
          </div>
          <Button
            type="button"
            variant={isAvailable ? "teal" : "outline"}
            disabled={isPending}
            onClick={handleAvailabilityToggle}
            data-testid="doctor-availability-toggle"
          >
            {isAvailable ? t("common.available") : t("common.unavailable")}
          </Button>
        </CardHeader>
      </Card>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="space-y-3">
        {days.map((draft) => (
          <Card key={draft.dayOfWeek}>
            <CardContent className="grid items-end gap-4 p-4 sm:grid-cols-2 lg:grid-cols-6">
              <div className="flex items-center gap-2.5 lg:col-span-1">
                <input
                  id={`active-${draft.dayOfWeek}`}
                  type="checkbox"
                  checked={draft.isActive}
                  onChange={(e) => updateDay(draft.dayOfWeek, { isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-[#159A91]"
                />
                <Label htmlFor={`active-${draft.dayOfWeek}`} className="font-semibold text-[#17324D]">
                  {t(`days.${draft.dayOfWeek}`)}
                </Label>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("doctorPortal.startTimeLabel")}</Label>
                <Input
                  type="time"
                  value={draft.startTime}
                  onChange={(e) => updateDay(draft.dayOfWeek, { startTime: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("doctorPortal.endTimeLabel")}</Label>
                <Input
                  type="time"
                  value={draft.endTime}
                  onChange={(e) => updateDay(draft.dayOfWeek, { endTime: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("doctorPortal.breakStartLabel")}</Label>
                <Input
                  type="time"
                  value={draft.breakStart}
                  onChange={(e) => updateDay(draft.dayOfWeek, { breakStart: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{t("doctorPortal.breakEndLabel")}</Label>
                <Input
                  type="time"
                  value={draft.breakEnd}
                  onChange={(e) => updateDay(draft.dayOfWeek, { breakEnd: e.target.value })}
                />
              </div>

              <Button
                type="button"
                variant="default"
                disabled={isPending}
                onClick={() => handleSaveDay(draft)}
                data-testid={`save-schedule-day-${draft.dayOfWeek}`}
              >
                {t("doctorPortal.saveDaySchedule")}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
