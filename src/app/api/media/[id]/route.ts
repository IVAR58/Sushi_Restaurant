import { db } from "@/db";
import { media } from "@/db/schema";
import { eq } from "drizzle-orm";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id); if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const [file] = await db.select().from(media).where(eq(media.id, id)).limit(1);
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(file.data, "base64")), { headers: { "Content-Type": file.contentType, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } });
}
