import crypto from "node:crypto";

export function generateInviteToken(): string {
  return crypto.randomBytes(24).toString("hex");
}

export function hashInviteToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
