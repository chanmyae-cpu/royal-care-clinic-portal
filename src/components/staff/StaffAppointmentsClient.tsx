"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, UserCheck, UserX, XCircle } from "lucide-react";
import { AppointmentCalendarView } from "@/components/shared/AppointmentCalendarView";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  cancelAppointmentAction,
  checkInAppointmentAction,
  updateAppointmentStatusAction,
} from "@/features/appointments/actions";
import { useRouter } from "@/i18n/navigation";
import type { EnrichedAppointment } from "@/types/domain";

export function StaffAppointmentsClient({
  appointments,
  timeZone,
}: {
  appointments: EnrichedAppointment[];
  timeZone: string;
}) {
  const t = useTranslations();
  const router = useRouter();
  const { showToast } = useToast();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<EnrichedAppointment | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleCheckIn(id: string) {
    setFeedback(null);
    startTransition(async () => {
      const res = await checkInAppointmentAction(id);
      if (res.ok) {
        setFeedback(t("staffPortal.checkInSuccess"));
        showToast(t("staffPortal.checkInSuccess"), "success");
        router.refresh();
      }
    });
  }

  function handleStatus(id: string, status: "completed" | "no_show") {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateAppointmentStatusAction({ appointmentId: id, status });
      if (res.ok) {
        setFeedback(t("doctorPortal.statusUpdated"));
        showToast(t("doctorPortal.statusUpdated"), "success");
        router.refresh();
      }
    });
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;
    const res = await cancelAppointmentAction({
      appointmentId: cancelTarget.id,
      cancellationReason: cancelReason.trim() || "Cancelled by clinic desk",
    });
    if (res.ok) {
      setCancelTarget(null);
      setCancelReason("");
      setFeedback(t("booking.cancelSuccess"));
      showToast(t("booking.cancelSuccess"), "success");
      startTransition(() => router.refresh());
    }
  }

  return (
    <div className="space-y-4">
      {feedback && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      <AppointmentCalendarView
        appointments={appointments}
        timeZone={timeZone}
        renderActions={(appt) => (
          <div className="flex flex-wrap justify-end gap-1.5">
            {appt.checked_in_at && (
              <Badge variant="gold">{t("staffPortal.checkedInBadge")}</Badge>
            )}
            {appt.status === "confirmed" && !appt.checked_in_at && (
              <Button
                type="button"
                variant="teal"
                size="sm"
                disabled={isPending}
                onClick={() => handleCheckIn(appt.id)}
              >
                <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t("staffPortal.markCheckedIn")}</span>
              </Button>
            )}
            {appt.status === "confirmed" && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStatus(appt.id, "completed")}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("doctorPortal.markCompleted")}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleStatus(appt.id, "no_show")}
                >
                  <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("doctorPortal.markNoShow")}</span>
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setCancelTarget(appt)}
                >
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("common.cancel")}</span>
                </Button>
              </>
            )}
          </div>
        )}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && setCancelTarget(null)}
        title={t("booking.cancelTitle")}
        description={t("booking.cancelConfirmPrompt")}
        confirmLabel={t("booking.cancelButton")}
        cancelLabel={t("common.close")}
        destructive
        onConfirm={handleConfirmCancel}
      >
        <div className="space-y-2">
          <Label>{t("booking.cancelReasonLabel")}</Label>
          <Textarea
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder={t("booking.cancelReasonPlaceholder")}
          />
        </div>
      </ConfirmDialog>
    </div>
  );
}
