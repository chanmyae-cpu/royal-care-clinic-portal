"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  adminCreateDoctorAction,
  adminToggleDoctorAvailabilityAction,
  adminUpdateDoctorAction,
} from "@/features/administration/actions";
import { useRouter } from "@/i18n/navigation";
import type { LocaleCode, SpecialtyRow } from "@/types/database";
import { pickLocalizedText, type PublicDoctor } from "@/types/domain";

export function AdminDoctorsManager({
  doctors,
  specialties,
}: {
  doctors: PublicDoctor[];
  specialties: SpecialtyRow[];
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();
  const { showToast } = useToast();
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
    specialtyId: specialties[0]?.id ?? "",
    qualificationEn: "",
    qualificationMy: "",
    bioEn: "",
    bioMy: "",
  });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [editingDoc, setEditingDoc] = useState<PublicDoctor | null>(null);
  const [editErrorMsg, setEditErrorMsg] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    doctorId: "",
    profileId: "",
    fullName: "",
    specialtyId: "",
    qualificationEn: "",
    qualificationMy: "",
    bioEn: "",
    bioMy: "",
    consultationInfoEn: "",
    consultationInfoMy: "",
    isAvailable: true,
  });
  const [isPending, startTransition] = useTransition();

  function openEditDialog(doc: PublicDoctor) {
    setEditErrorMsg(null);
    setSuccessMsg(null);
    setEditingDoc(doc);
    setEditForm({
      doctorId: doc.id,
      profileId: doc.profile_id,
      fullName: doc.full_name,
      specialtyId: doc.specialty_id,
      qualificationEn: doc.qualification_en,
      qualificationMy: doc.qualification_my,
      bioEn: doc.bio_en,
      bioMy: doc.bio_my,
      consultationInfoEn: doc.consultation_info_en,
      consultationInfoMy: doc.consultation_info_my,
      isAvailable: doc.is_available,
    });
  }

  function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setEditErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminUpdateDoctorAction(editForm);
      if (!res.ok) {
        const firstErr = Object.values(res.fieldErrors ?? {})[0] ?? res.errorMessage;
        const msg =
          firstErr && t.has(firstErr) ? t(firstErr) : (firstErr ?? t("common.unexpectedError"));
        setEditErrorMsg(msg);
        showToast(msg, "error");
        return;
      }
      setEditingDoc(null);
      setSuccessMsg(t("adminPortal.doctorUpdated"));
      showToast(t("adminPortal.doctorUpdated"), "success");
      router.refresh();
    });
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    startTransition(async () => {
      const res = await adminCreateDoctorAction(form);
      if (!res.ok) {
        const key = res.errorMessage ?? "common.unexpectedError";
        setErrorMsg(t.has(key) ? t(key) : key);
        return;
      }
      setSuccessMsg(t("common.active"));
      setForm({
        ...form,
        fullName: "",
        email: "",
        phone: "",
        password: "",
        qualificationEn: "",
        qualificationMy: "",
        bioEn: "",
        bioMy: "",
      });
      router.refresh();
    });
  }

  function handleToggle(doc: PublicDoctor) {
    startTransition(async () => {
      await adminToggleDoctorAvailabilityAction(doc.id, doc.profile_id, !doc.is_available);
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.addDoctorTitle")}</CardTitle>
        </CardHeader>
        <form onSubmit={handleCreate}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t("auth.fullNameLabel")}</Label>
                <Input
                  required
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.emailLabel")}</Label>
                <Input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.phoneLabel")}</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.passwordLabel")}</Label>
                <Input
                  type="password"
                  required
                  minLength={8}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>{t("booking.selectSpecialty")}</Label>
                <Select
                  value={form.specialtyId}
                  onChange={(e) => setForm({ ...form, specialtyId: e.target.value })}
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickLocalizedText(locale, s.name_en, s.name_my)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.qualificationEnLabel")}</Label>
                <Input
                  required
                  value={form.qualificationEn}
                  onChange={(e) => setForm({ ...form, qualificationEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.qualificationMyLabel")}</Label>
                <Input
                  required
                  value={form.qualificationMy}
                  onChange={(e) => setForm({ ...form, qualificationMy: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.bioEnLabel")}</Label>
                <Textarea
                  required
                  value={form.bioEn}
                  onChange={(e) => setForm({ ...form, bioEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.bioMyLabel")}</Label>
                <Textarea
                  required
                  value={form.bioMy}
                  onChange={(e) => setForm({ ...form, bioMy: e.target.value })}
                />
              </div>
            </div>

            {errorMsg && <p className="text-sm text-[#B91C1C]">{errorMsg}</p>}
            {successMsg && <p className="text-sm text-[#15803D]">{successMsg}</p>}

            <div className="flex justify-end">
              <Button type="submit" variant="teal" disabled={isPending}>
                {t("common.create")}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {doctors.map((doc) => (
          <Card key={doc.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <p className="font-semibold text-[#17324D]">{doc.full_name}</p>
                <p className="text-xs text-[#64748B]">
                  {pickLocalizedText(locale, doc.specialty.name_en, doc.specialty.name_my)}
                </p>
                <Badge variant={doc.is_available ? "success" : "default"} className="mt-2">
                  {doc.is_available ? t("common.active") : t("common.inactive")}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => openEditDialog(doc)}
                >
                  {t("common.edit")}
                </Button>
                <Button
                  type="button"
                  variant={doc.is_available ? "outline" : "teal"}
                  size="sm"
                  disabled={isPending}
                  onClick={() => handleToggle(doc)}
                >
                  {doc.is_available
                    ? t("adminPortal.deactivateDoctor")
                    : t("adminPortal.activateDoctor")}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={Boolean(editingDoc)}
        onOpenChange={(open) => {
          if (!open) setEditingDoc(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("adminPortal.editDoctorTitle")}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("auth.fullNameLabel")}</Label>
                <Input
                  required
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("booking.selectSpecialty")}</Label>
                <Select
                  value={editForm.specialtyId}
                  onChange={(e) => setEditForm({ ...editForm, specialtyId: e.target.value })}
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {pickLocalizedText(locale, s.name_en, s.name_my)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.qualificationEnLabel")}</Label>
                <Input
                  required
                  value={editForm.qualificationEn}
                  onChange={(e) => setEditForm({ ...editForm, qualificationEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.qualificationMyLabel")}</Label>
                <Input
                  required
                  value={editForm.qualificationMy}
                  onChange={(e) => setEditForm({ ...editForm, qualificationMy: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.consultationInfoEnLabel")}</Label>
                <Input
                  value={editForm.consultationInfoEn}
                  onChange={(e) =>
                    setEditForm({ ...editForm, consultationInfoEn: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.consultationInfoMyLabel")}</Label>
                <Input
                  value={editForm.consultationInfoMy}
                  onChange={(e) =>
                    setEditForm({ ...editForm, consultationInfoMy: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.bioEnLabel")}</Label>
                <Textarea
                  required
                  value={editForm.bioEn}
                  onChange={(e) => setEditForm({ ...editForm, bioEn: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("doctorPortal.bioMyLabel")}</Label>
                <Textarea
                  required
                  value={editForm.bioMy}
                  onChange={(e) => setEditForm({ ...editForm, bioMy: e.target.value })}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <input
                id="edit-doctor-available"
                type="checkbox"
                checked={editForm.isAvailable}
                onChange={(e) => setEditForm({ ...editForm, isAvailable: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-[#159A91]"
              />
              <Label htmlFor="edit-doctor-available">
                {t("doctorPortal.availabilityToggleLabel")}
              </Label>
            </div>

            {editErrorMsg && <p className="text-sm text-[#B91C1C]">{editErrorMsg}</p>}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingDoc(null)}
                disabled={isPending}
              >
                {t("common.cancel")}
              </Button>
              <Button type="submit" variant="teal" disabled={isPending}>
                {isPending ? t("common.saving") : t("common.save")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
