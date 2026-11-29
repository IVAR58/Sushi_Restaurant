import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
  ),
  title: "Sushi Garden Alger | L’art du sushi au prix qui ravit",
  description:
    "Sushi, rolls et boxes préparés avec soin à Alger. Livraison dans la wilaya d’Alger et à emporter.",
  icons: {
    icon: "/logo.svg",
  },
  openGraph: {
    title: "Sushi Garden Alger",
    description:
      "L’art du sushi au prix qui ravit. Livraison & à emporter à Alger.",
    type: "website",
    images: ["/images/hero-sushi.jpg"],
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
