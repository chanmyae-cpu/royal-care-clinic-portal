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
import { getAllClinicAppointments } from "@/features/appointments/queries";
import { getClinicSettings } from "@/features/clinic/queries";
import { formatClinicDate, zonedDateTimeToUtc } from "@/lib/date-time/yangon";
import type { LocaleCode } from "@/types/database";
import { pickLocalizedText } from "@/types/domain";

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

  const chartHeight = 160;
  const barWidth = 36;
  const gap = 22;
  const chartWidth = Math.max(360, trends.length * (barWidth + gap) + 32);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle>{t("adminPortal.trendsTitle")}</CardTitle>
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#159A91]" aria-hidden="true" />
            {t("adminPortal.chartLegendConfirmed")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#15803D]" aria-hidden="true" />
            {t("adminPortal.chartLegendCompleted")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-[#B91C1C]" aria-hidden="true" />
            {t("adminPortal.chartLegendCancelled")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-400" aria-hidden="true" />
            {t("adminPortal.chartLegendNoShow")}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {trends.length === 0 ? (
          <EmptyState title={t("common.noData")} />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
              <svg
                viewBox={`0 0 ${chartWidth} ${chartHeight + 36}`}
                className="h-48 w-full min-w-[340px]"
                role="img"
                aria-label={t("adminPortal.trendsTitle")}
              >
                {[0.25, 0.5, 0.75, 1].map((step) => {
                  const y = chartHeight - step * (chartHeight - 16);
                  return (
                    <line
                      key={step}
                      x1={8}
                      x2={chartWidth - 8}
                      y1={y}
                      y2={y}
                      stroke="#E2E8F0"
                      strokeDasharray="3 3"
                    />
                  );
                })}
                {trends.map((item, index) => {
                  const x = 18 + index * (barWidth + gap);
                  const usableH = chartHeight - 16;
                  const scale = (count: number) => (count / maxTotal) * usableH;

                  const confirmedH = scale(item.confirmed);
                  const completedH = scale(item.completed);
                  const cancelledH = scale(item.cancelled);
                  const noShowH = scale(item.noShow);

                  let currentY = chartHeight;
                  const segments = [
                    { count: item.confirmed, h: confirmedH, fill: "#159A91", label: t("statuses.confirmed") },
                    { count: item.completed, h: completedH, fill: "#15803D", label: t("statuses.completed") },
                    { count: item.cancelled, h: cancelledH, fill: "#B91C1C", label: t("statuses.cancelled") },
                    { count: item.noShow, h: noShowH, fill: "#94A3B8", label: t("statuses.no_show") },
                  ];

                  return (
                    <g key={item.dateYmd}>
                      {segments.map((seg) => {
                        if (seg.h <= 0) return null;
                        currentY -= seg.h;
                        return (
                          <rect
                            key={seg.label}
                            x={x}
                            y={currentY}
                            width={barWidth}
                            height={Math.max(2, seg.h)}
                            rx={3}
                            fill={seg.fill}
                          >
                            <title>{`${item.dateYmd} · ${seg.label}: ${seg.count}`}</title>
                          </rect>
                        );
                      })}
                      <text
                        x={x + barWidth / 2}
                        y={Math.max(12, currentY - 5)}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="600"
                        fill="#17324D"
                      >
                        {item.total}
                      </text>
                      <text
                        x={x + barWidth / 2}
                        y={chartHeight + 18}
                        textAnchor="middle"
                        fontSize="10"
                        fill="#64748B"
                      >
                        {item.dateYmd.slice(5)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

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
          </>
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

export async function SpecialtyBreakdownSection() {
  const [rawLocale, t, appointments] = await Promise.all([
    getLocale(),
    getTranslations(),
    getAllClinicAppointments(),
  ]);
  const locale = (rawLocale === "my" ? "my" : "en") as LocaleCode;

  const counts = new Map<string, { label: string; total: number }>();
  for (const appt of appointments) {
    if (!appt.doctor) continue;
    const key = appt.doctor.specialty_name_en;
    const label = pickLocalizedText(
      locale,
      appt.doctor.specialty_name_en,
      appt.doctor.specialty_name_my
    );
    const current = counts.get(key) ?? { label, total: 0 };
    current.total += 1;
    counts.set(key, current);
  }

  const rows = Array.from(counts.values()).sort((a, b) => b.total - a.total);
  const grandTotal = Math.max(1, rows.reduce((sum, r) => sum + r.total, 0));

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("adminPortal.specialtyBreakdownTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {rows.length === 0 ? (
          <EmptyState title={t("common.noData")} />
        ) : (
          rows.map((row) => {
            const pct = Math.round((row.total / grandTotal) * 100);
            return (
              <div key={row.label} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-[#17324D]">{row.label}</span>
                  <span className="text-xs font-semibold text-[#64748B]">
                    {row.total} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-[#17324D]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
