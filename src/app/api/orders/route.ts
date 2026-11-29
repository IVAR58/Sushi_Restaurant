import { db } from "@/db";
import { orderItems, orderReceipts, orders } from "@/db/schema";
import { getStoreData } from "@/lib/data";
import { checkRateLimit } from "@/lib/auth";
import { detectFile, sameOrigin } from "@/lib/files";
import { ALGER_COMMUNES, couponDiscount, productPrice } from "@/lib/types";
import { z } from "zod";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
class OrderInputError extends Error {}
const payloadSchema = z.object({
  customerName: z.string().trim().min(2).max(140), phone: z.string().trim().regex(/^[+0-9\s().-]{8,25}$/),
  fulfillment: z.enum(["delivery", "pickup"]), zoneId: z.number().int().positive().nullable(), address: z.string().trim().max(500), instructions: z.string().trim().max(1000),
  paymentMethod: z.enum(["baridimob", "cash"]), promoCode: z.string().trim().max(50), expectedTotal: z.number().int().min(0),
  items: z.array(z.object({ productId: z.number().int().positive(), quantity: z.number().int().min(1).max(20), options: z.array(z.string().max(120)).max(20) })).min(1).max(50),
});
export async function POST(request: Request) {
  try {
    if (!sameOrigin(request)) return NextResponse.json({ error: "Requête non autorisée." }, { status: 403 });
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
    if (!checkRateLimit(`order:${ip}`, 30, 60 * 60 * 1000)) return NextResponse.json({ error: "Trop de tentatives. Veuillez réessayer plus tard." }, { status: 429 });
    if (Number(request.headers.get("content-length") || 0) > 5 * 1024 * 1024) throw new OrderInputError("La commande ou le justificatif est trop volumineux.");
    const form = await request.formData();
    const raw = form.get("payload");
    if (typeof raw !== "string") throw new OrderInputError("Commande invalide.");
    let json: unknown; try { json = JSON.parse(raw); } catch { throw new OrderInputError("Commande invalide."); }
    const parsed = payloadSchema.safeParse(json);
    if (!parsed.success) throw new OrderInputError("Vérifiez les coordonnées et les articles de votre commande.");
    const input = parsed.data;
    const data = await getStoreData();
    const zone = input.fulfillment === "delivery" ? data.zones.find(z => z.id === input.zoneId && z.active && ALGER_COMMUNES.includes(z.name)) : null;
    if (input.fulfillment === "delivery" && (!zone || input.address.length < 5)) throw new OrderInputError("Cette commune n’est pas desservie ou l’adresse est incomplète. Livraison uniquement dans la wilaya d’Alger.");
    if (input.items.reduce((sum, l) => sum + l.quantity, 0) > 100) throw new OrderInputError("La commande contient trop d’articles.");
    const snapshots = input.items.map(line => {
      const product = data.products.find(p => p.id === line.productId && p.available);
      if (!product) throw new OrderInputError("Un article n’est plus disponible. Veuillez actualiser la page.");
      const allowed = product.options.split("\n").map(s => s.trim()).filter(Boolean);
      if (new Set(line.options).size !== line.options.length || line.options.some(o => !allowed.includes(o))) throw new OrderInputError("Une option sélectionnée n’est plus disponible.");
      return { productId: product.id, productName: product.name, quantity: line.quantity, unitPrice: productPrice(product, data.promotions), options: line.options.join(", ") };
    });
    const subtotal = snapshots.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    const coupon = couponDiscount(input.items, data.products, data.promotions, input.promoCode);
    if (input.promoCode && !coupon.promotion) throw new OrderInputError("Ce code promotionnel est invalide ou ne s’applique pas à votre panier.");
    const fee = zone?.fee || 0;
    if (input.expectedTotal !== subtotal - coupon.discount + fee) throw new OrderInputError("Le montant a changé. Actualisez la page et vérifiez votre commande avant de payer.");
    let receipt: { data: string; contentType: string; filename: string } | null = null;
    if (input.paymentMethod === "baridimob") {
      const file = form.get("receipt");
      if (!(file instanceof File) || file.size === 0 || file.size > 4 * 1024 * 1024) throw new OrderInputError("Ajoutez un justificatif JPG, PNG, WebP ou PDF de 4 Mo maximum.");
      const buffer = Buffer.from(await file.arrayBuffer());
      const contentType = detectFile(buffer);
      if (!contentType) throw new OrderInputError("Format de justificatif non accepté.");
      receipt = { data: buffer.toString("base64"), contentType, filename: `justificatif.${contentType === "application/pdf" ? "pdf" : contentType.split("/")[1]}` };
    }
    const [order] = await db.transaction(async tx => {
      const created = await tx.insert(orders).values({ customerName: input.customerName, phone: input.phone, fulfillment: input.fulfillment, commune: zone?.name || "", address: input.fulfillment === "delivery" ? input.address : "", instructions: input.instructions, paymentMethod: input.paymentMethod, paymentStatus: input.paymentMethod === "baridimob" ? "pending" : "cash_due", status: input.paymentMethod === "baridimob" ? "pending_payment" : "pending", subtotal, discount: coupon.discount, deliveryFee: fee, total: subtotal - coupon.discount + fee, promoCode: coupon.promotion?.code || "" }).returning();
      await tx.insert(orderItems).values(snapshots.map(line => ({ ...line, orderId: created[0].id })));
      if (receipt) await tx.insert(orderReceipts).values({ ...receipt, orderId: created[0].id });
      return created;
    });
    return NextResponse.json({ id: order.id, total: order.total, status: order.status }, { status: 201 });
  } catch (error) {
    const message = error instanceof OrderInputError ? error.message : "Impossible d’enregistrer la commande. Veuillez réessayer.";
    if (!(error instanceof OrderInputError)) console.error("Order error:", error);
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
