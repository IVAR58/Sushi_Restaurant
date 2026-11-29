import { db } from "@/db";
import { media } from "@/db/schema";
import { isAdmin } from "@/lib/auth";
import { detectFile, sameOrigin } from "@/lib/files";
import { NextResponse } from "next/server";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!await isAdmin()) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
  try {
    if (Number(request.headers.get("content-length") || 0) > 26 * 1024 * 1024) throw new Error("Fichier limité à 25 Mo.");
    const form = await request.formData(); const file = form.get("file");
    if (!(file instanceof File) || file.size === 0 || file.size > 25 * 1024 * 1024) throw new Error("Fichier limité à 25 Mo.");
    const buffer = Buffer.from(await file.arrayBuffer()); const contentType = detectFile(buffer, true);
    if (!contentType) throw new Error("Formats acceptés : JPG, PNG, WebP, MP4 et WebM.");
    const [saved] = await db.insert(media).values({ contentType, data: buffer.toString("base64") }).returning({ id: media.id });
    return NextResponse.json({ url: `/api/media/${saved.id}` });
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Envoi impossible." }, { status: 400 }); }
}
