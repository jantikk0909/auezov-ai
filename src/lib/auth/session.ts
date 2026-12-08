import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { UserRole } from "@/types/platform";

export const SESSION_COOKIE = "auezov_session";

export const DEMO_ACCOUNT_IDS = {
  student: "user-student-demo",
  teacher: "user-teacher-demo",
  admin: "user-admin-demo"
} satisfies Record<UserRole, string>;

export const SEEDED_ACCOUNT_IDS = new Set<string>([
  ...Object.values(DEMO_ACCOUNT_IDS),
  "user-student-2",
  "user-student-3",
  "user-teacher-pending"
]);

declare global {
  var __auezovLocalSessionKey: Buffer | undefined;
}

function getSecretKey(): Uint8Array {
  const configuredKey = process.env.JWT_SECRET;
  if (configuredKey) return new TextEncoder().encode(configuredKey);

  return (globalThis.__auezovLocalSessionKey ??= crypto.randomBytes(32));
}

export interface SessionPayload {
  userId: string;
  email: string;
  fullName: string;
  role: UserRole;
}

export function hashPassword(password: string): string {
  const salt = "auezov_salt_v1";
  return crypto.scryptSync(password, salt, 32).toString("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  const computed = hashPassword(password);
  return crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(hash));
}

export function hashAnswerKey(answer: unknown): string {
  const normalized = JSON.stringify(answer);
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    return {
      userId: String(payload.userId),
      email: String(payload.email),
      fullName: String(payload.fullName),
      role: payload.role as UserRole
    };
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}
