import { db } from "@/db";
import { adminAccounts } from "@/db/schema";
import { checkRateLimit, createSession, endSession, hashPassword, verifyPassword } from "@/lib/auth";
import { sameOrigin } from "@/lib/files";
import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "node:crypto";
const equalSecret = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    if (!sameOrigin(request)) return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
    if (!checkRateLimit(`login:${ip}`, 8)) return NextResponse.json({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, { status: 429 });
    const body = await request.json();
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length > 200) return NextResponse.json({ error: "Identifiants invalides." }, { status: 400 });
    const [account] = await db.select().from(adminAccounts).limit(1);
    if (!account) {
      if (!body.setup || password.length < 12) return NextResponse.json({ error: "Créez un mot de passe d’au moins 12 caractères." }, { status: 400 });
      if (!process.env.ADMIN_SETUP_TOKEN) return NextResponse.json({ error: "Définissez ADMIN_SETUP_TOKEN sur le serveur avant la configuration initiale." }, { status: 503 });
      if (typeof body.setupToken !== "string" || !equalSecret(body.setupToken, process.env.ADMIN_SETUP_TOKEN)) return NextResponse.json({ error: "Code de configuration incorrect." }, { status: 403 });
      const created = await db.insert(adminAccounts).values({ id: 1, passwordHash: hashPassword(password) }).onConflictDoNothing().returning();
      if (!created.length) return NextResponse.json({ error: "Le compte existe déjà. Connectez-vous." }, { status: 409 });
    } else if (!verifyPassword(password, account.passwordHash)) {
      return NextResponse.json({ error: "Mot de passe incorrect." }, { status: 401 });
    }
    const secure = request.headers.get("x-forwarded-proto") === "https" || new URL(request.url).protocol === "https:";
    await createSession(secure);
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ error: "Connexion impossible." }, { status: 400 }); }
}
export async function DELETE(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  await endSession(); return NextResponse.json({ ok: true });
}
