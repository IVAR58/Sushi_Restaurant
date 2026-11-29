import { boolean, integer, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  description: text("description").notNull().default(""),
  image: text("image").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
});

export const products = pgTable("products", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
  name: varchar("name", { length: 140 }).notNull(),
  description: text("description").notNull().default(""),
  price: integer("price").notNull(),
  image: text("image").notNull().default(""),
  pieces: varchar("pieces", { length: 50 }).notNull().default(""),
  options: text("options").notNull().default(""),
  available: boolean("available").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const deliveryZones = pgTable("delivery_zones", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  fee: integer("fee").notNull().default(0),
  estimatedTime: varchar("estimated_time", { length: 120 }).notNull().default("45–60 min"),
  active: boolean("active").notNull().default(true),
});

export const promotions = pgTable("promotions", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 140 }).notNull(),
  code: varchar("code", { length: 50 }).notNull().default(""),
  percent: integer("percent").notNull(),
  productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }),
  startsAt: varchar("starts_at", { length: 10 }).notNull().default(""),
  endsAt: varchar("ends_at", { length: 10 }).notNull().default(""),
  active: boolean("active").notNull().default(true),
});

export const settings = pgTable("settings", {
  key: varchar("key", { length: 100 }).primaryKey(),
  value: text("value").notNull().default(""),
});

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  customerName: varchar("customer_name", { length: 140 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  fulfillment: varchar("fulfillment", { length: 20 }).notNull(),
  commune: varchar("commune", { length: 120 }).notNull().default(""),
  address: text("address").notNull().default(""),
  instructions: text("instructions").notNull().default(""),
  paymentMethod: varchar("payment_method", { length: 20 }).notNull(),
  paymentStatus: varchar("payment_status", { length: 30 }).notNull(),
  status: varchar("status", { length: 30 }).notNull(),
  subtotal: integer("subtotal").notNull(),
  discount: integer("discount").notNull().default(0),
  deliveryFee: integer("delivery_fee").notNull().default(0),
  total: integer("total").notNull(),
  promoCode: varchar("promo_code", { length: 50 }).notNull().default(""),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: integer("product_id").references(() => products.id, { onDelete: "set null" }),
  productName: varchar("product_name", { length: 140 }).notNull(),
  quantity: integer("quantity").notNull(),
  unitPrice: integer("unit_price").notNull(),
  options: text("options").notNull().default(""),
});

export const orderReceipts = pgTable("order_receipts", {
  orderId: integer("order_id").primaryKey().references(() => orders.id, { onDelete: "cascade" }),
  contentType: varchar("content_type", { length: 100 }).notNull(),
  filename: varchar("filename", { length: 200 }).notNull(),
  data: text("data").notNull(),
});

export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  contentType: varchar("content_type", { length: 100 }).notNull(),
  data: text("data").notNull(),
});

export const adminAccounts = pgTable("admin_accounts", {
  id: integer("id").primaryKey(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const adminSessions = pgTable("admin_sessions", {
  id: serial("id").primaryKey(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
