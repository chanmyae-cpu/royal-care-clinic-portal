import { getTranslations, setRequestLocale } from "next-intl/server";
import { Bell, CalendarPlus, Search } from "lucide-react";
import { PatientAppointmentCard } from "@/components/patient/PatientAppointmentCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { getPatientAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { getUserNotifications } from "@/features/notifications/queries";
import { requireRole } from "@/lib/auth/guards";
import { Link } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export default async function PatientDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["patient"]);
  const [t, settings, appointments, notifications] = await Promise.all([
    getTranslations(),
    getClinicSettings(),
    session.patientId ? getPatientAppointments(session.patientId) : Promise.resolve([]),
    getUserNotifications(session.userId),
  ]);

  const nowIso = new Date().toISOString();
  const upcoming = appointments
    .filter((a) => a.status === "confirmed" && a.starts_at >= nowIso)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const nextAppt = upcoming[0];
  const recentHistory = appointments.slice(0, 4);
  const recentNotifications = notifications.slice(0, 4);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#17324D]">
            {t("patientPortal.welcome", { name: session.profile.full_name })}
          </h1>
          {session.patientReference && (
            <p className="mt-1 text-sm text-[#64748B]">
              {t("patientPortal.patientRefLabel")}:{" "}
              <span className="font-mono font-semibold text-[#17324D]">
                {session.patientReference}
              </span>
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button asChild variant="outline">
            <Link href="/doctors">
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>{t("patientPortal.quickSearchTitle")}</span>
            </Link>
          </Button>
          <Button asChild variant="teal" data-testid="patient-book-cta">
            <Link href="/patient/book">
              <CalendarPlus className="h-4 w-4" aria-hidden="true" />
              <span>{t("public.bookCta")}</span>
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-semibold text-[#17324D]">
            {t("patientPortal.nextAppointmentTitle")}
          </h2>
          {nextAppt ? (
            <PatientAppointmentCard
              appointment={nextAppt}
              timeZone={settings.clinic_timezone}
              cancellationDeadlineHours={settings.cancellation_deadline_hours}
              advanceDays={settings.booking_advance_days}
            />
          ) : (
            <EmptyState
              title={t("patientPortal.noUpcoming")}
              action={
                <Button asChild variant="teal">
                  <Link href="/patient/book">{t("public.bookCta")}</Link>
                </Button>
              }
            />
          )}

          <div className="pt-2">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[#17324D]">
                {t("patientPortal.historyTitle")}
              </h2>
              <Link
                href="/patient/history"
                className="text-sm font-medium text-[#159A91] hover:underline"
              >
                {t("common.viewDetails")}
              </Link>
            </div>
            {recentHistory.length === 0 ? (
              <EmptyState title={t("patientPortal.noHistory")} />
            ) : (
              <div className="space-y-3">
                {recentHistory.map((appt) => (
                  <PatientAppointmentCard
                    key={appt.id}
                    appointment={appt}
                    timeZone={settings.clinic_timezone}
                    cancellationDeadlineHours={settings.cancellation_deadline_hours}
                    advanceDays={settings.booking_advance_days}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#17324D]">
              <Bell className="h-4 w-4 text-[#159A91]" aria-hidden="true" />
              <span>{t("patientPortal.notificationsTitle")}</span>
            </h2>
            <Link
              href="/patient/notifications"
              className="text-sm font-medium text-[#159A91] hover:underline"
            >
              {t("common.all")}
            </Link>
          </div>
          <Card>
            <CardContent className="divide-y divide-slate-100 p-4">
              {recentNotifications.length === 0 ? (
                <p className="py-4 text-center text-sm text-[#64748B]">
                  {t("patientPortal.noNotifications")}
                </p>
              ) : (
                recentNotifications.map((n) => (
                  <div key={n.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-[#17324D]">
                      {pickLocalizedText(typedLocale, n.title_en, n.title_my)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {pickLocalizedText(typedLocale, n.message_en, n.message_my)}
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
