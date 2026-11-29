import { hasAdmin, isAdmin } from "@/lib/auth";
import AdminApp from "@/components/admin";
import type { Metadata } from "next";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Gestion privée | Sushi Garden", robots: { index: false, follow: false } };
export default async function AdminPage() {
  const [configured, authenticated] = await Promise.all([hasAdmin(), isAdmin()]);
  return <AdminApp initialAuthenticated={authenticated} initialConfigured={configured} setupTokenRequired={!!process.env.ADMIN_SETUP_TOKEN} />;
}
