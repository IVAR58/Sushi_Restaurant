import { db } from "@/db";
import { adminAccounts, categories, deliveryZones, orders, products, promotions, settings } from "@/db/schema";
import { isAdmin, hashPassword, verifyPassword } from "@/lib/auth";
import { defaultSettings } from "@/lib/data";
import { safeUrl, sameOrigin } from "@/lib/files";
import { ALGER_COMMUNES } from "@/lib/types";
import { eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";
const image = z.string().max(2000).refine(safeUrl, "Adresse de fichier invalide.");
const categorySchema = z.object({ name: z.string().trim().min(1).max(120), description: z.string().max(2000), image, sortOrder: z.number().int().min(0).max(10000), visible: z.boolean(), productIds: z.array(z.number().int().positive()).max(500).optional() });
const productSchema = z.object({ name: z.string().trim().min(1).max(140), description: z.string().max(3000), price: z.number().int().min(0).max(10000000), image, pieces: z.string().max(50), options: z.string().max(2000), categoryId: z.number().int().positive().nullable(), available: z.boolean(), featured: z.boolean(), sortOrder: z.number().int().min(0).max(10000) });
const zoneSchema = z.object({ name: z.string().refine(v => ALGER_COMMUNES.includes(v), "Choisissez une commune de la wilaya d’Alger."), fee: z.number().int().min(0).max(100000), estimatedTime: z.string().trim().min(1).max(120), active: z.boolean() });
const promoSchema = z.object({ name: z.string().trim().min(1).max(140), code: z.string().trim().max(50).transform(v => v.toUpperCase()), percent: z.number().int().min(1).max(100), productId: z.number().int().positive().nullable(), startsAt: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/), endsAt: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/), active: z.boolean() }).refine(v => !v.startsAt || !v.endsAt || v.startsAt <= v.endsAt, "Dates incohérentes.");
const orderSchema = z.object({ status: z.enum(["pending", "pending_payment", "confirmed", "preparing", "completed", "cancelled"]).optional(), paymentStatus: z.enum(["pending", "verified", "refused", "cash_due"]).optional(), notes: z.string().max(4000).optional() });
type Params = { params: Promise<{ resource: string }> };
const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
async function authorize(request: Request) { return await isAdmin() && sameOrigin(request); }

async function write(request: Request, context: Params, update: boolean) {
  if (!await authorize(request)) return fail("Non autorisé.", 401);
  try {
    const resource = (await context.params).resource;
    const body = await request.json(); const id = Number(body.id);
    if (update && resource !== "settings" && resource !== "password" && (!Number.isInteger(id) || id < 1)) return fail("Identifiant invalide.");
    if (resource === "categories") {
      const { productIds, ...values } = categorySchema.parse(body);
      const result = await db.transaction(async tx => {
        const rows = update ? await tx.update(categories).set(values).where(eq(categories.id, id)).returning() : await tx.insert(categories).values(values).returning();
        if (!rows.length) throw new Error("Catégorie introuvable.");
        if (productIds) {
          await tx.update(products).set({ categoryId: null }).where(eq(products.categoryId, rows[0].id));
          if (productIds.length) await tx.update(products).set({ categoryId: rows[0].id }).where(inArray(products.id, productIds));
        }
        return rows[0];
      });
      return NextResponse.json(result);
    }
    if (resource === "products") {
      const values = productSchema.parse(body);
      const rows = update ? await db.update(products).set(values).where(eq(products.id, id)).returning() : await db.insert(products).values(values).returning();
      if (!rows.length) return fail("Produit introuvable.", 404);
      return NextResponse.json(rows[0]);
    }
    if (resource === "zones") {
      const values = zoneSchema.parse(body);
      const existing = await db.select().from(deliveryZones).where(eq(deliveryZones.name, values.name));
      if (existing.some(zone => zone.id !== id)) return fail("Cette commune existe déjà.");
      const rows = update ? await db.update(deliveryZones).set(values).where(eq(deliveryZones.id, id)).returning() : await db.insert(deliveryZones).values(values).returning();
      if (!rows.length) return fail("Commune introuvable.", 404);
      return NextResponse.json(rows[0]);
    }
    if (resource === "promotions") {
      const values = promoSchema.parse(body);
      const rows = update ? await db.update(promotions).set(values).where(eq(promotions.id, id)).returning() : await db.insert(promotions).values(values).returning();
      if (!rows.length) return fail("Promotion introuvable.", 404);
      return NextResponse.json(rows[0]);
    }
    if (resource === "orders" && update) {
      const values = orderSchema.parse(body); const [order] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
      if (!order) return fail("Commande introuvable.", 404);
      if (order.paymentMethod === "cash" && values.paymentStatus && values.paymentStatus !== "cash_due") return fail("Ce paiement est prévu en espèces.");
      if (order.paymentMethod === "baridimob" && values.paymentStatus === "cash_due") return fail("Moyen de paiement incorrect.");
      const newPayment = values.paymentStatus || order.paymentStatus; const newStatus = values.status || order.status;
      if (order.paymentMethod === "baridimob" && ["confirmed", "preparing", "completed"].includes(newStatus) && newPayment !== "verified") return fail("Vérifiez le paiement BaridiMob avant de confirmer la commande.");
      const [updated] = await db.update(orders).set(values).where(eq(orders.id, id)).returning(); return NextResponse.json(updated);
    }
    if (resource === "settings" && update) {
      const input = z.record(z.string(), z.string().max(5000)).parse(body.values);
      const allowed = Object.keys(defaultSettings); const urlKeys = ["logo", "instagram", "maps", "heroImage", "heroVideo", "boxImage", "comboImage", "specialtyImage", "baridiQr"];
      for (const [key, value] of Object.entries(input)) {
        if (!allowed.includes(key) || (urlKeys.includes(key) && !safeUrl(value))) return fail("Paramètre ou adresse invalide.");
      }
      await db.transaction(async tx => { for (const [key, value] of Object.entries(input)) await tx.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } }); });
      return NextResponse.json({ ok: true });
    }
    if (resource === "password" && update) {
      const values = z.object({ currentPassword: z.string().max(200), newPassword: z.string().min(12).max(200) }).parse(body);
      const [account] = await db.select().from(adminAccounts).limit(1);
      if (!account || !verifyPassword(values.currentPassword, account.passwordHash)) return fail("Mot de passe actuel incorrect.");
      await db.update(adminAccounts).set({ passwordHash: hashPassword(values.newPassword) }).where(eq(adminAccounts.id, account.id));
      return NextResponse.json({ ok: true });
    }
    return fail("Ressource inconnue.", 404);
  } catch (error) {
    console.error("Admin write:", error);
    if (error instanceof z.ZodError) return fail(error.issues[0]?.message || "Données invalides.");
    return fail(error instanceof Error && /introuvable/.test(error.message) ? error.message : "Impossible d’enregistrer. Vérifiez les informations saisies.");
  }
}
export async function POST(request: Request, context: Params) { return write(request, context, false); }
export async function PUT(request: Request, context: Params) { return write(request, context, true); }
export async function DELETE(request: Request, context: Params) {
  if (!await authorize(request)) return fail("Non autorisé.", 401);
  try {
    const resource = (await context.params).resource; const body = await request.json(); const id = Number(body.id);
    if (!Number.isInteger(id) || id < 1) return fail("Identifiant invalide.");
    if (resource === "categories") await db.delete(categories).where(eq(categories.id, id));
    else if (resource === "products") await db.delete(products).where(eq(products.id, id));
    else if (resource === "zones") await db.delete(deliveryZones).where(eq(deliveryZones.id, id));
    else if (resource === "promotions") await db.delete(promotions).where(eq(promotions.id, id));
    else return fail("Ressource inconnue.", 404);
    return NextResponse.json({ ok: true });
  } catch { return fail("Suppression impossible."); }
}
