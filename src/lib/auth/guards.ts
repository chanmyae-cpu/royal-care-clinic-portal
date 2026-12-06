import { redirect } from "@/i18n/navigation";
import { getDefaultPortalPath } from "@/lib/permissions/rbac";
import type { LocaleCode, UserRole } from "@/types/database";
import type { AuthenticatedSession } from "@/types/domain";
import { getOptionalSession } from "./session";

export async function requireAuthenticatedSession(
  locale: LocaleCode
): Promise<AuthenticatedSession> {
  const session = await getOptionalSession();
  if (!session) {
    redirect({ href: "/login", locale });
    throw new Error("UNAUTHENTICATED");
  }
  return session;
}

export async function requireRole(
  locale: LocaleCode,
  allowedRoles: UserRole[]
): Promise<AuthenticatedSession> {
  const session = await requireAuthenticatedSession(locale);

  if (!allowedRoles.includes(session.profile.role)) {
    redirect({ href: getDefaultPortalPath(session.profile.role), locale });
    throw new Error("FORBIDDEN");
  }

  return session;
}
