"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { updateClinicSettingsAction } from "@/features/administration/actions";
import { useRouter } from "@/i18n/navigation";
import type { ClinicSettingsRow } from "@/types/database";

export function AdminSettingsForm({ settings }: { settings: ClinicSettingsRow }) {
  const t = useTranslations();
  const router = useRouter();
  const { showToast } = useToast();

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
    clinicOpeningHours: settings.clinic_opening_hours,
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
        const msg = firstErr && t.has(firstErr) ? t(firstErr) : t("common.unexpectedError");
        setErrorMsg(msg);
        showToast(msg, "error");
        return;
      }
      setSaved(true);
      showToast(t("adminPortal.settingsSaved"), "success");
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

          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <h3 className="text-sm font-semibold text-[#17324D]">
              {t("adminPortal.openingHoursSection")}
            </h3>
            <div className="space-y-2.5">
              {(
                [
                  { key: "monday", dayIndex: "1" },
                  { key: "tuesday", dayIndex: "2" },
                  { key: "wednesday", dayIndex: "3" },
                  { key: "thursday", dayIndex: "4" },
                  { key: "friday", dayIndex: "5" },
                  { key: "saturday", dayIndex: "6" },
                  { key: "sunday", dayIndex: "0" },
                ] as const
              ).map(({ key, dayIndex }) => {
                const entry = form.clinicOpeningHours[key] ?? {
                  open: "09:00",
                  close: "17:00",
                  closed: false,
                };
                return (
                  <div
                    key={key}
                    className="grid items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2 sm:grid-cols-[140px_110px_1fr_1fr]"
                  >
                    <span className="text-sm font-medium text-[#17324D]">
                      {t(`days.${dayIndex}`)}
                    </span>
                    <label className="flex items-center gap-2 text-xs text-[#64748B]">
                      <input
                        type="checkbox"
                        checked={entry.closed}
                        onChange={(e) => {
                          const closed = e.target.checked;
                          setForm({
                            ...form,
                            clinicOpeningHours: {
                              ...form.clinicOpeningHours,
                              [key]: {
                                open: closed ? null : entry.open || "09:00",
                                close: closed ? null : entry.close || "17:00",
                                closed,
                              },
                            },
                          });
                        }}
                        className="h-4 w-4 rounded border-slate-300 text-[#159A91]"
                      />
                      {t("public.closedLabel")}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#64748B]">
                        {t("doctorPortal.startTimeLabel")}
                      </span>
                      <Input
                        type="time"
                        disabled={entry.closed}
                        value={entry.open ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            clinicOpeningHours: {
                              ...form.clinicOpeningHours,
                              [key]: { ...entry, open: e.target.value || "09:00" },
                            },
                          })
                        }
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#64748B]">
                        {t("doctorPortal.endTimeLabel")}
                      </span>
                      <Input
                        type="time"
                        disabled={entry.closed}
                        value={entry.close ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            clinicOpeningHours: {
                              ...form.clinicOpeningHours,
                              [key]: { ...entry, close: e.target.value || "17:00" },
                            },
                          })
                        }
                      />
                    </div>
                  </div>
                );
              })}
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
