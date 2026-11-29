import { db } from "@/db";
import { orderItems, orderReceipts, orders } from "@/db/schema";
import { isAdmin } from "@/lib/auth";
import { getStoreData } from "@/lib/data";
import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!await isAdmin()) return NextResponse.json({ error: "Non autorisé." }, { status: 401 });
  const [store, allOrders, items, receipts] = await Promise.all([
    getStoreData(true), db.select().from(orders).orderBy(desc(orders.createdAt)), db.select().from(orderItems), db.select({ orderId: orderReceipts.orderId }).from(orderReceipts),
  ]);
  return NextResponse.json({ ...store, orders: allOrders, orderItems: items, receiptOrderIds: receipts.map(r => r.orderId) }, { headers: { "Cache-Control": "no-store" } });
}
