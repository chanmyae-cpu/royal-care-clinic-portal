"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { DoctorScheduleEditor } from "@/components/doctor/DoctorScheduleEditor";
import { TimeOffManager } from "@/components/doctor/TimeOffManager";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label, Select } from "@/components/ui/input";
import type { LocaleCode, ScheduleExceptionRow } from "@/types/database";
import { pickLocalizedText, type PublicDoctor } from "@/types/domain";

export function AdminSchedulesClient({
  doctors,
  exceptions,
}: {
  doctors: PublicDoctor[];
  exceptions: ScheduleExceptionRow[];
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(doctors[0]?.id ?? "");

  const selectedDoctor = useMemo(
    () => doctors.find((d) => d.id === selectedDoctorId) ?? doctors[0] ?? null,
    [doctors, selectedDoctorId]
  );

  const visibleExceptions = useMemo(() => {
    if (!selectedDoctor) return exceptions.filter((ex) => ex.doctor_id === null);
    return exceptions.filter(
      (ex) => ex.doctor_id === null || ex.doctor_id === selectedDoctor.id
    );
  }, [exceptions, selectedDoctor]);

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.doctorSchedulesTitle")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {doctors.length === 0 ? (
            <EmptyState title={t("common.noData")} />
          ) : (
            <>
              <div className="max-w-md space-y-1.5">
                <Label htmlFor="admin-schedule-doctor-select">
                  {t("adminPortal.selectDoctorLabel")}
                </Label>
                <Select
                  id="admin-schedule-doctor-select"
                  value={selectedDoctor?.id ?? ""}
                  onChange={(e) => setSelectedDoctorId(e.target.value)}
                >
                  {doctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.full_name} —{" "}
                      {pickLocalizedText(locale, doc.specialty.name_en, doc.specialty.name_my)}
                    </option>
                  ))}
                </Select>
              </div>

              {selectedDoctor && (
                <DoctorScheduleEditor
                  key={selectedDoctor.id}
                  doctorId={selectedDoctor.id}
                  initialSchedules={selectedDoctor.schedules}
                  initialIsAvailable={selectedDoctor.is_available}
                />
              )}
            </>
          )}
        </CardContent>
      </Card>

      <TimeOffManager
        key={selectedDoctor?.id ?? "clinic"}
        doctorId={selectedDoctor?.id ?? null}
        exceptions={visibleExceptions}
        allowClinicClosure
      />
    </div>
  );
}
