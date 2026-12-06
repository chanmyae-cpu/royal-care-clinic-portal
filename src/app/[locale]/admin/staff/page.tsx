import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminStaffManager } from "@/components/admin/AdminStaffManager";
import {
  getAllStaffAndAdminProfiles,
  getStaffInvitations,
} from "@/features/administration/queries";
import { getSpecialties } from "@/features/clinic/queries";
import { requireRole } from "@/lib/auth/guards";
import type { LocaleCode } from "@/types/database";

export default async function AdminStaffPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const typedLocale = (locale === "my" ? "my" : "en") as LocaleCode;
  setRequestLocale(typedLocale);

  const session = await requireRole(typedLocale, ["admin"]);
  const [t, invitations, members, specialties] = await Promise.all([
    getTranslations(),
    getStaffInvitations(),
    getAllStaffAndAdminProfiles(),
    getSpecialties(true),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-[#17324D]">{t("adminPortal.staffTitle")}</h1>
      <AdminStaffManager
        invitations={invitations}
        members={members}
        specialties={specialties}
        currentAdminId={session.userId}
      />
    </div>
  );
}
