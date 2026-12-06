import { getTranslations, setRequestLocale } from "next-intl/server";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/EmptyState";
import { getAdminAuditLogs } from "@/features/administration/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import { formatClinicDateTime } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";

export default async function AdminAuditLogsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  await requireRole(typedLocale, ["admin"]);
  const [t, logs, settings] = await Promise.all([
    getTranslations(),
    getAdminAuditLogs(100),
    getClinicSettings(),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.auditLogsTitle")}</h1>
      {logs.length === 0 ? (
        <EmptyState title={t("common.noData")} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("booking.selectDate")}</TableHead>
              <TableHead>{t("adminPortal.auditActionCol")}</TableHead>
              <TableHead>{t("adminPortal.inviteRoleLabel")}</TableHead>
              <TableHead>{t("adminPortal.auditEntityCol")}</TableHead>
              <TableHead>{t("adminPortal.auditDetailsCol")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="text-xs text-[#64748B]">
                  {formatClinicDateTime(log.created_at, typedLocale, settings.clinic_timezone)}
                </TableCell>
                <TableCell className="font-mono text-xs font-semibold text-[#17324D]">
                  {log.action}
                </TableCell>
                <TableCell className="text-xs">
                  {log.actor_role ? t(`roles.${log.actor_role}`) : "—"}
                </TableCell>
                <TableCell className="text-xs">
                  {log.entity_type} ({log.entity_id ?? "—"})
                </TableCell>
                <TableCell className="max-w-xs truncate font-mono text-xs text-[#64748B]">
                  {JSON.stringify(log.details)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
