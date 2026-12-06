"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { PatientWithProfile } from "@/features/patients/queries";
import { Link } from "@/i18n/navigation";

export function PatientSearchClient({
  patients,
  detailBasePath = "/staff/patients",
}: {
  patients: PatientWithProfile[];
  detailBasePath?: string;
}) {
  const t = useTranslations();
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.patient_reference.toLowerCase().includes(q) ||
        p.profile.full_name.toLowerCase().includes(q) ||
        p.profile.email.toLowerCase().includes(q) ||
        (p.profile.phone ?? "").toLowerCase().includes(q)
    );
  }, [patients, query]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("staffPortal.patientSearchPlaceholder")}
          className="pl-9"
          data-testid="staff-patient-search-input"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("common.noData")} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("patientPortal.patientRefLabel")}</TableHead>
              <TableHead>{t("auth.fullNameLabel")}</TableHead>
              <TableHead>{t("auth.phoneLabel")}</TableHead>
              <TableHead>{t("auth.emailLabel")}</TableHead>
              <TableHead className="text-right">{t("common.viewDetails")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-mono text-xs font-semibold text-[#17324D]">
                  {p.patient_reference}
                </TableCell>
                <TableCell className="font-medium">{p.profile.full_name}</TableCell>
                <TableCell>{p.profile.phone || "—"}</TableCell>
                <TableCell>{p.profile.email}</TableCell>
                <TableCell className="text-right">
                  <Button asChild variant="outline" size="sm">
                    <Link href={`${detailBasePath}/${p.id}`}>{t("common.viewDetails")}</Link>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
