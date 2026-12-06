"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { updateClinicSettingsAction } from "@/features/administration/actions";
import { useRouter } from "@/i18n/navigation";
import type { ClinicSettingsRow } from "@/types/database";

export function AdminSettingsForm({ settings }: { settings: ClinicSettingsRow }) {
  const t = useTranslations();
  const router = useRouter();

  const [form, setForm] = useState({
    clinicNameEn: settings.clinic_name_en,
    clinicNameMy: settings.clinic_name_my,
    clinicTimezone: settings.clinic_timezone,
    appointmentDurationMinutes: settings.appointment_duration_minutes,
    cancellationDeadlineHours: settings.cancellation_deadline_hours,
    bookingAdvanceDays: settings.booking_advance_days,
    contactAddressEn: settings.contact_address_en,
    contactAddressMy: settings.contact_address_my,
    contactPhone: settings.contact_phone,
    contactEmail: settings.contact_email,
    notificationsEnabled: settings.notifications_enabled,
  });
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setErrorMsg(null);
    startTransition(async () => {
      const res = await updateClinicSettingsAction(form);
      if (!res.ok) {
        const firstErr = Object.values(res.fieldErrors ?? {})[0] ?? res.errorMessage;
        setErrorMsg(firstErr && t.has(firstErr) ? t(firstErr) : t("common.unexpectedError"));
        return;
      }
      setSaved(true);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("adminPortal.settingsTitle")}</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("adminPortal.clinicNameEnLabel")}</Label>
              <Input
                required
                value={form.clinicNameEn}
                onChange={(e) => setForm({ ...form, clinicNameEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("adminPortal.clinicNameMyLabel")}</Label>
              <Input
                required
                value={form.clinicNameMy}
                onChange={(e) => setForm({ ...form, clinicNameMy: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("adminPortal.timezoneInputLabel")}</Label>
              <Input
                required
                value={form.clinicTimezone}
                onChange={(e) => setForm({ ...form, clinicTimezone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("adminPortal.durationInputLabel")}</Label>
              <Input
                type="number"
                min={10}
                max={120}
                value={form.appointmentDurationMinutes}
                onChange={(e) =>
                  setForm({ ...form, appointmentDurationMinutes: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("adminPortal.cancellationHoursLabel")}</Label>
              <Input
                type="number"
                min={0}
                max={168}
                value={form.cancellationDeadlineHours}
                onChange={(e) =>
                  setForm({ ...form, cancellationDeadlineHours: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("adminPortal.advanceDaysLabel")}</Label>
              <Input
                type="number"
                min={1}
                max={180}
                value={form.bookingAdvanceDays}
                onChange={(e) =>
                  setForm({ ...form, bookingAdvanceDays: Number(e.target.value) })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("public.addressLabel")} (EN)</Label>
              <Input
                value={form.contactAddressEn}
                onChange={(e) => setForm({ ...form, contactAddressEn: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("public.addressLabel")} (MY)</Label>
              <Input
                value={form.contactAddressMy}
                onChange={(e) => setForm({ ...form, contactAddressMy: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("public.phoneLabel")}</Label>
              <Input
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("public.emailLabel")}</Label>
              <Input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <input
              id="notifications-enabled"
              type="checkbox"
              checked={form.notificationsEnabled}
              onChange={(e) => setForm({ ...form, notificationsEnabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#159A91]"
            />
            <Label htmlFor="notifications-enabled">
              {t("adminPortal.notificationsEnabledLabel")}
            </Label>
          </div>

          {saved && <p className="text-sm font-medium text-[#15803D]">{t("adminPortal.settingsSaved")}</p>}
          {errorMsg && <p className="text-sm font-medium text-[#B91C1C]">{errorMsg}</p>}

          <div className="flex justify-end">
            <Button type="submit" variant="teal" disabled={isPending}>
              {isPending ? t("common.saving") : t("common.save")}
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}
