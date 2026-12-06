"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  staffBookAppointmentAction,
  walkInRegisterAndBookAction,
} from "@/features/appointments/actions";
import type { PatientWithProfile } from "@/features/patients/queries";
import { addDaysToYmd, getTodayYmdInTimeZone } from "@/lib/date-time/yangon";
import { useRouter } from "@/i18n/navigation";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText, type AppointmentSlot, type PublicDoctor } from "@/types/domain";

export function StaffCreateBookingForm({
  mode,
  doctors,
  patients = [],
  timeZone,
  advanceDays,
}: {
  mode: "existing" | "walk_in";
  doctors: PublicDoctor[];
  patients?: PatientWithProfile[];
  timeZone: string;
  advanceDays: number;
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();

  const todayYmd = getTodayYmdInTimeZone(new Date(), timeZone);
  const maxYmd = addDaysToYmd(todayYmd, advanceDays);

  const [patientId, setPatientId] = useState(patients[0]?.id ?? "");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
  const [dateYmd, setDateYmd] = useState(todayYmd);
  const [slots, setSlots] = useState<AppointmentSlot[]>([]);
  const [loadedKey, setLoadedKey] = useState("");
  const [selectedSlotIso, setSelectedSlotIso] = useState("");
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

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

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessRef(null);

    startTransition(async () => {
      const res =
        mode === "existing"
          ? await staffBookAppointmentAction({
              patientId,
              doctorId,
              startsAtIso: selectedSlotIso,
              reason,
              bookingSource: "staff",
            })
          : await walkInRegisterAndBookAction({
              fullName,
              email,
              phone,
              doctorId,
              startsAtIso: selectedSlotIso,
              reason,
            });

      if (!res.ok || !res.data) {
        const key = res.errorMessage ?? "common.unexpectedError";
        setErrorMsg(t.has(key) ? t(key) : key);
        await refreshSlots(doctorId, dateYmd);
        return;
      }

      setSuccessRef(res.data.booking_reference);
      setReason("");
      await refreshSlots(doctorId, dateYmd);
      router.refresh();
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {mode === "walk_in"
            ? t("staffPortal.walkInTitle")
            : t("staffPortal.createAppointmentTitle")}
        </CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-5">
          {mode === "existing" ? (
            <div className="space-y-1.5">
              <Label>{t("staffPortal.selectPatientLabel")}</Label>
              <Select
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                required
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.profile.full_name} ({p.patient_reference})
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t("auth.fullNameLabel")}</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("auth.fullNamePlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.emailLabel")}</Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("auth.emailPlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.phoneLabel")}</Label>
                <Input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("auth.phonePlaceholder")}
                />
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>{t("booking.selectDoctor")}</Label>
              <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                {doctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.full_name} —{" "}
                    {pickLocalizedText(locale, doc.specialty.name_en, doc.specialty.name_my)}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>{t("booking.selectDate")}</Label>
              <Input
                type="date"
                min={todayYmd}
                max={maxYmd}
                value={dateYmd}
                onChange={(e) => setDateYmd(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>{t("booking.availableSlotsTitle")}</Label>
            {loadingSlots ? (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-9" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <p className="text-sm text-[#64748B]">{t("booking.noSlotsForDate")}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {slots.map((slot) => (
                  <button
                    key={slot.startsAtIso}
                    type="button"
                    onClick={() => setSelectedSlotIso(slot.startsAtIso)}
                    className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer ${
                      selectedSlotIso === slot.startsAtIso
                        ? "border-[#159A91] bg-[#159A91] text-white"
                        : "border-slate-200 bg-white text-[#17324D]"
                    }`}
                  >
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{slot.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>{t("booking.reasonLabel")}</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>

          {errorMsg && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          {successRef && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>
                {mode === "walk_in"
                  ? t("staffPortal.walkInSuccess")
                  : t("booking.bookingConfirmedTitle")}{" "}
                ({successRef})
              </span>
            </div>
          )}

          <div className="flex justify-end">
            <Button type="submit" variant="teal" disabled={!selectedSlotIso || isPending}>
              {t("booking.confirmBookingButton")}
            </Button>
          </div>
        </CardContent>
      </form>
    </Card>
  );
}
