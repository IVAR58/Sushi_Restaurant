import { db } from "@/db";
import { adminAccounts, adminSessions } from "@/db/schema";
import { eq, gt, and } from "drizzle-orm";
import { cookies } from "next/headers";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE = "sg_admin_session";
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export function hashPassword(password: string) { const salt = randomBytes(16).toString("hex"); return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`; }
export function verifyPassword(password: string, stored: string) {
  const [salt, digest] = stored.split(":");
  if (!salt || !digest) return false;
  const expected = Buffer.from(digest, "hex");
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export async function hasAdmin() { return (await db.select({ id: adminAccounts.id }).from(adminAccounts).limit(1)).length > 0; }
export async function isAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length !== 64) return false;
  const rows = await db.select({ id: adminSessions.id }).from(adminSessions).where(and(eq(adminSessions.tokenHash, hashToken(token)), gt(adminSessions.expiresAt, new Date()))).limit(1);
  return rows.length > 0;
}
export async function createSession(secure: boolean) {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12);
  await db.insert(adminSessions).values({ tokenHash: hashToken(token), expiresAt });
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "strict", secure, path: "/", expires: expiresAt });
}
export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(token)));
  jar.delete(COOKIE);
}

const attempts = new Map<string, { count: number; until: number }>();
export function checkRateLimit(key: string, max = 8, windowMs = 15 * 60 * 1000) {
  const now = Date.now(); const current = attempts.get(key);
  if (!current || current.until < now) { attempts.set(key, { count: 1, until: now + windowMs }); return true; }
  if (current.count >= max) return false;
  current.count++; return true;
}
