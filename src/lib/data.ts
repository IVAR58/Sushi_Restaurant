import { db } from "@/db";
import { categories, deliveryZones, products, promotions, settings } from "@/db/schema";
import { asc } from "drizzle-orm";
import type { StoreData } from "./types";

export const defaultSettings: Record<string, string> = {
  logo: "/logo.svg", phone: "0540 45 41 62", address: "Tribunal Abane Ramdane, Alger Centre", hours: "Tous les jours · 10h – 22h30", weekendHours: "Week-end · jusqu’à 23h30", instagram: "https://www.instagram.com/sushigardendz/", maps: "https://maps.app.goo.gl/W3p8zt38X3Vh51w57",
  heroEyebrow: "SUSHI GARDEN · ALGER CENTRE", heroTitle: "L’ART DU SUSHI,", heroSecondLine: "AU PRIX QUI", heroAccent: "RAVIT.", heroDescription: "Du savoir-faire, de la fraîcheur et beaucoup de goût. Le Japon s’invite à votre table, à Alger.", heroImage: "/images/hero-sushi.jpg", heroVideo: "/videos/sushi-preparation.mp4",
  categoriesTitle: "À CHACUN SON SUSHI", categoriesDescription: "Des classiques aux créations maison, trouvez votre bonheur.", featuredTitle: "LES INCONTOURNABLES", featuredDescription: "Les favoris de la maison, préparés avec soin.", boxTitle: "LE BONHEUR EN BOX", boxDescription: "À partager ou à garder pour soi. Nos assortiments réunissent le meilleur de Sushi Garden dans une seule box.", boxImage: "/images/box.jpg", comboTitle: "BIEN ACCOMPAGNÉS.", comboDescription: "Des menus généreux pour les petites et grandes envies.", comboImage: "/images/combo.jpg", promoTitle: "LE PLAISIR, ENCORE PLUS DOUX.", specialtyTitle: "LE GOÛT DU DÉTAIL.", specialtyDescription: "Du riz délicatement assaisonné aux découpes généreuses : chaque pièce est préparée avec attention, pour le plaisir de chaque bouchée.", specialtyImage: "/images/special.jpg", ctaTitle: "UNE ENVIE DE SUSHI ?", deliveryText: "Vos envies de sushi voyagent dans la wilaya d’Alger. Choisissez votre commune pour connaître les frais et le délai.",
  baridiAccount: "", baridiName: "Sushi Garden", baridiInstructions: "Effectuez votre virement puis joignez une capture du reçu. La commande sera confirmée après vérification par notre équipe.", baridiQr: "",
};

export async function ensureSeeded() {
  await db.transaction(async tx => {
    const marker = await tx.insert(settings).values({ key: "__seeded", value: "1" }).onConflictDoNothing().returning();
    if (!marker.length) return;
    await tx.insert(settings).values(Object.entries(defaultSettings).map(([key, value]) => ({ key, value })));
    const cats = await tx.insert(categories).values([
      { name: "California Rolls", description: "Des rolls généreux, tout en fraîcheur.", image: "/images/california.jpg", sortOrder: 1 },
      { name: "Maki", description: "Les petits classiques enroulés avec soin.", image: "/images/maki.jpg", sortOrder: 2 },
      { name: "Nigiri", description: "Une belle tranche, un riz délicat.", image: "/images/nigiri.jpg", sortOrder: 3 },
      { name: "Sashimi", description: "La fraîcheur dans sa plus simple expression.", image: "/images/sashimi.jpg", sortOrder: 4 },
      { name: "Special Rolls", description: "Les créations signature de la maison.", image: "/images/special.jpg", sortOrder: 5 },
      { name: "Sushi Boxes", description: "Tous vos favoris réunis dans une box.", image: "/images/box.jpg", sortOrder: 6 },
      { name: "Menus & Combos", description: "De belles associations à savourer ensemble.", image: "/images/combo.jpg", sortOrder: 7 },
      { name: "Promotions", description: "Nos offres gourmandes du moment.", image: "/images/box.jpg", sortOrder: 8 },
    ]).returning();
    const cat = (name: string) => cats.find(c => c.name === name)!.id;
    const prods = await tx.insert(products).values([
      { categoryId: cat("California Rolls"), name: "California Saumon Avocat", description: "Saumon fondant, avocat et sésame, roulés dans un riz délicatement assaisonné.", price: 1100, pieces: "8 pièces", image: "/images/california.jpg", featured: true, sortOrder: 1 },
      { categoryId: cat("Maki"), name: "Maki Saumon", description: "Le grand classique : saumon frais, riz vinaigré et algue nori.", price: 850, pieces: "8 pièces", image: "/images/maki.jpg", featured: true, sortOrder: 2 },
      { categoryId: cat("Nigiri"), name: "Nigiri Saumon", description: "De généreuses tranches de saumon sur un riz façonné à la main.", price: 950, pieces: "4 pièces", image: "/images/nigiri.jpg", featured: true, sortOrder: 3 },
      { categoryId: cat("Special Rolls"), name: "Garden Special Roll", description: "Un roll signature au saumon, avocat et sauce maison.", price: 1500, pieces: "8 pièces", image: "/images/special.jpg", featured: true, sortOrder: 4 },
      { categoryId: cat("Sashimi"), name: "Sashimi Saumon", description: "De fines tranches de saumon, pour les amateurs de simplicité.", price: 1450, pieces: "8 pièces", image: "/images/sashimi.jpg", sortOrder: 5 },
      { categoryId: cat("Sushi Boxes"), name: "Box Garden", description: "Un assortiment de rolls, maki et nigiri à partager.", price: 3200, pieces: "24 pièces", image: "/images/box.jpg", featured: true, sortOrder: 6 },
      { categoryId: cat("Sushi Boxes"), name: "Box Découverte", description: "Un bel assortiment pour découvrir les saveurs de la maison.", price: 2300, pieces: "16 pièces", image: "/images/combo.jpg", sortOrder: 7 },
      { categoryId: cat("Menus & Combos"), name: "Menu Duo", description: "Une sélection généreuse de pièces à savourer à deux.", price: 4200, pieces: "32 pièces", image: "/images/combo.jpg", sortOrder: 8 },
      { categoryId: cat("Promotions"), name: "Box Plaisir", description: "Une box composée de nos pièces préférées, à partager sans hésiter.", price: 2800, pieces: "20 pièces", image: "/images/box.jpg", sortOrder: 9 },
    ]).returning();
    await tx.insert(promotions).values({ name: "L’offre du moment", code: "", percent: 10, productId: prods.find(p => p.name === "Box Plaisir")!.id, active: true });
    await tx.insert(deliveryZones).values([
      { name: "Alger Centre", fee: 250, estimatedTime: "30–45 min" }, { name: "Sidi M'Hamed", fee: 300, estimatedTime: "35–50 min" }, { name: "Belouizdad", fee: 350, estimatedTime: "40–55 min" }, { name: "Bab El Oued", fee: 350, estimatedTime: "40–55 min" }, { name: "El Biar", fee: 350, estimatedTime: "40–55 min" }, { name: "Hydra", fee: 400, estimatedTime: "45–60 min" }, { name: "Kouba", fee: 400, estimatedTime: "45–60 min" }, { name: "Hussein Dey", fee: 400, estimatedTime: "45–60 min" }, { name: "Bir Mourad Raïs", fee: 400, estimatedTime: "45–60 min" }, { name: "Dély Ibrahim", fee: 500, estimatedTime: "50–70 min" }, { name: "Birkhadem", fee: 500, estimatedTime: "50–70 min" }, { name: "Chéraga", fee: 550, estimatedTime: "50–70 min" },
    ]);
  });
}

export async function getStoreData(includeHidden = false): Promise<StoreData> {
  await ensureSeeded();
  const [allCategories, allProducts, zones, allPromotions, allSettings] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id)),
    db.select().from(products).orderBy(asc(products.sortOrder), asc(products.id)),
    db.select().from(deliveryZones).orderBy(asc(deliveryZones.name)),
    db.select().from(promotions).orderBy(asc(promotions.id)),
    db.select().from(settings),
  ]);
  const cats = includeHidden ? allCategories : allCategories.filter(c => c.visible);
  const visibleIds = new Set(cats.map(c => c.id));
  return {
    categories: cats,
    products: includeHidden ? allProducts : allProducts.filter(p => p.categoryId !== null && visibleIds.has(p.categoryId)),
    zones: includeHidden ? zones : zones.filter(z => z.active),
    promotions: includeHidden ? allPromotions : allPromotions.filter(p => p.active),
    settings: { ...defaultSettings, ...Object.fromEntries(allSettings.filter(s => s.key !== "__seeded").map(s => [s.key, s.value])) },
  };
}
