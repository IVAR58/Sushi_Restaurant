import { db } from "@/db";
import { orderReceipts } from "@/db/schema";
import { isAdmin } from "@/lib/auth";
import { eq } from "drizzle-orm";
export const dynamic = "force-dynamic";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!await isAdmin()) return new Response("Non autorisé", { status: 401 });
  const id = Number((await params).id); if (!Number.isInteger(id) || id <= 0) return new Response(null, { status: 404 });
  const [file] = await db.select().from(orderReceipts).where(eq(orderReceipts.orderId, id)).limit(1);
  if (!file) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(Buffer.from(file.data, "base64")), { headers: { "Content-Type": file.contentType, "Content-Disposition": `inline; filename="${file.filename}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox" } });
}
