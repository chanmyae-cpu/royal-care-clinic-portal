import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/shared/EmptyState";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getAppointmentDailyTrends,
  type DailyAppointmentTrend,
} from "@/features/administration/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { formatClinicDate, zonedDateTimeToUtc } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";

export async function AppointmentTrendsCard({
  trends,
  locale,
  timeZone,
}: {
  trends: DailyAppointmentTrend[];
  locale: LocaleCode;
  timeZone: string;
}) {
  const t = await getTranslations();
  const maxTotal = Math.max(1, ...trends.map((item) => item.total));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("adminPortal.trendsTitle")}</CardTitle>
      </CardHeader>
      <CardContent>
        {trends.length === 0 ? (
          <EmptyState title={t("common.noData")} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("booking.selectDate")}</TableHead>
                <TableHead>{t("adminPortal.appointmentCountCol")}</TableHead>
                <TableHead className="text-right">{t("statuses.confirmed")}</TableHead>
                <TableHead className="text-right">{t("statuses.completed")}</TableHead>
                <TableHead className="text-right">{t("statuses.cancelled")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trends.map((item) => {
                const widthPercent = Math.round((item.total / maxTotal) * 100);
                const dateObj = zonedDateTimeToUtc(item.dateYmd, "12:00", timeZone);
                return (
                  <TableRow key={item.dateYmd}>
                    <TableCell className="font-medium text-[#17324D]">
                      {formatClinicDate(dateObj, locale, timeZone)}
                    </TableCell>
                    <TableCell className="min-w-[180px]">
                      <div className="flex items-center gap-3">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-[#159A91]"
                            style={{ width: `${widthPercent}%` }}
                          />
                        </div>
                        <span className="w-7 text-right text-xs font-semibold text-[#17324D]">
                          {item.total}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right">{item.confirmed}</TableCell>
                    <TableCell className="text-right text-[#15803D]">{item.completed}</TableCell>
                    <TableCell className="text-right text-[#B91C1C]">{item.cancelled}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export async function AppointmentTrendsSection() {
  const [rawLocale, settings] = await Promise.all([getLocale(), getClinicSettings()]);
  const locale = (rawLocale === "my" ? "my" : "en") as LocaleCode;
  const trends = await getAppointmentDailyTrends(settings.clinic_timezone);

  return (
    <AppointmentTrendsCard
      trends={trends}
      locale={locale}
      timeZone={settings.clinic_timezone}
    />
  );
}
