"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { CheckCircle2, UserX } from "lucide-react";
import { AppointmentCalendarView } from "@/components/shared/AppointmentCalendarView";
import { Button } from "@/components/ui/button";
import { updateAppointmentStatusAction } from "@/features/appointments/actions";
import { useRouter } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import type { EnrichedAppointment } from "@/types/domain";

export function DoctorAppointmentsClient({
  appointments,
  timeZone,
}: {
  appointments: EnrichedAppointment[];
  timeZone: string;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleStatus(appointmentId: string, status: "completed" | "no_show") {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateAppointmentStatusAction({ appointmentId, status });
      if (res.ok) {
        setFeedback(t("doctorPortal.statusUpdated"));
        router.refresh();
      }
    });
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
        showDoctorColumn={false}
        renderActions={(appt) => (
          <div className="flex flex-wrap justify-end gap-1.5">
            <Button asChild variant="outline" size="sm">
              <Link href={`/doctor/appointments/${appt.id}`}>{t("common.viewDetails")}</Link>
            </Button>
            {appt.status === "confirmed" && (
              <>
                <Button
                  type="button"
                  variant="teal"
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
              </>
            )}
          </div>
        )}
      />
    </div>
  );
}
