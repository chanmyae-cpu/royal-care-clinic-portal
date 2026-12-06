"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Copy, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  adminUpdateUserRoleOrStatusAction,
  createStaffInvitationAction,
  revokeStaffInvitationAction,
} from "@/features/administration/actions";
import { useRouter } from "@/i18n/navigation";
import type {
  LocaleCode,
  ProfileRow,
  SpecialtyRow,
  StaffInvitationRow,
  UserRole,
} from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

export function AdminStaffManager({
  invitations,
  members,
  specialties,
  currentAdminId,
}: {
  invitations: StaffInvitationRow[];
  members: ProfileRow[];
  specialties: SpecialtyRow[];
  currentAdminId: string;
}) {
  const locale = useLocale() as LocaleCode;
  const t = useTranslations();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [invitedRole, setInvitedRole] = useState<"staff" | "doctor" | "admin">("staff");
  const [specialtyId, setSpecialtyId] = useState(specialties[0]?.id ?? "");
  const [generatedLink, setGeneratedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setGeneratedLink(null);
    startTransition(async () => {
      const res = await createStaffInvitationAction({
        fullName,
        email,
        invitedRole,
        specialtyId: invitedRole === "doctor" ? specialtyId : null,
      });

      if (!res.ok || !res.data) {
        setErrorMsg(res.errorMessage ?? t("common.unexpectedError"));
        return;
      }

      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setGeneratedLink(`${origin}/${locale}${res.data.invitePath}`);
      setFullName("");
      setEmail("");
      router.refresh();
    });
  }

  function handleRevoke(id: string) {
    startTransition(async () => {
      await revokeStaffInvitationAction(id);
      router.refresh();
    });
  }

  function handleRoleChange(profileId: string, role: UserRole) {
    startTransition(async () => {
      await adminUpdateUserRoleOrStatusAction(profileId, { role });
      router.refresh();
    });
  }

  function handleToggleActive(profile: ProfileRow) {
    startTransition(async () => {
      await adminUpdateUserRoleOrStatusAction(profile.id, { isActive: !profile.is_active });
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.inviteMemberTitle")}</CardTitle>
        </CardHeader>
        <form onSubmit={handleInvite}>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label>{t("auth.fullNameLabel")}</Label>
                <Input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("auth.emailLabel")}</Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("adminPortal.inviteRoleLabel")}</Label>
                <Select
                  value={invitedRole}
                  onChange={(e) =>
                    setInvitedRole(e.target.value as "staff" | "doctor" | "admin")
                  }
                >
                  <option value="staff">{t("roles.staff")}</option>
                  <option value="doctor">{t("roles.doctor")}</option>
                  <option value="admin">{t("roles.admin")}</option>
                </Select>
              </div>
              {invitedRole === "doctor" && (
                <div className="space-y-1.5">
                  <Label>{t("adminPortal.inviteSpecialtyLabel")}</Label>
                  <Select
                    value={specialtyId}
                    onChange={(e) => setSpecialtyId(e.target.value)}
                  >
                    {specialties.map((s) => (
                      <option key={s.id} value={s.id}>
                        {pickLocalizedText(locale, s.name_en, s.name_my)}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
            </div>

            {errorMsg && <p className="text-sm text-[#B91C1C]">{errorMsg}</p>}

            {generatedLink && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                <p className="font-medium">{t("adminPortal.inviteLinkGenerated")}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <code className="break-all rounded bg-white px-2.5 py-1 text-xs text-[#17324D]">
                    {generatedLink}
                  </code>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await navigator.clipboard.writeText(generatedLink);
                      setCopied(true);
                    }}
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </Button>
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <Button type="submit" variant="teal" disabled={isPending}>
                {t("adminPortal.sendInviteButton")}
              </Button>
            </div>
          </CardContent>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("adminPortal.staffTitle")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("auth.fullNameLabel")}</TableHead>
                <TableHead>{t("auth.emailLabel")}</TableHead>
                <TableHead>{t("adminPortal.inviteRoleLabel")}</TableHead>
                <TableHead>{t("staffPortal.filterStatus")}</TableHead>
                <TableHead className="text-right">{t("common.edit")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="font-medium">{m.full_name}</TableCell>
                  <TableCell>{m.email}</TableCell>
                  <TableCell>
                    <Select
                      value={m.role}
                      disabled={m.id === currentAdminId || isPending}
                      onChange={(e) => handleRoleChange(m.id, e.target.value as UserRole)}
                      className="h-8 w-36"
                    >
                      <option value="doctor">{t("roles.doctor")}</option>
                      <option value="staff">{t("roles.staff")}</option>
                      <option value="admin">{t("roles.admin")}</option>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Badge variant={m.is_active ? "success" : "destructive"}>
                      {m.is_active ? t("common.active") : t("common.inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {m.id !== currentAdminId && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={isPending}
                        onClick={() => handleToggleActive(m)}
                      >
                        {m.is_active
                          ? t("adminPortal.deactivateDoctor")
                          : t("adminPortal.activateDoctor")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("nav.admin.staff")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("auth.fullNameLabel")}</TableHead>
                <TableHead>{t("auth.emailLabel")}</TableHead>
                <TableHead>{t("adminPortal.inviteRoleLabel")}</TableHead>
                <TableHead>{t("staffPortal.filterStatus")}</TableHead>
                <TableHead className="text-right">{t("common.edit")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invitations.map((inv) => (
                <TableRow key={inv.id}>
                  <TableCell className="font-medium">{inv.full_name}</TableCell>
                  <TableCell>{inv.email}</TableCell>
                  <TableCell>{t(`roles.${inv.invited_role}`)}</TableCell>
                  <TableCell>
                    <Badge variant={inv.status === "pending" ? "gold" : "default"}>
                      {t(`statuses.${inv.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {inv.status === "pending" && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleRevoke(inv.id)}
                      >
                        {t("adminPortal.revokeInvite")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
