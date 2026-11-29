export type Category = { id: number; name: string; description: string; image: string; sortOrder: number; visible: boolean };
export type Product = { id: number; categoryId: number | null; name: string; description: string; price: number; image: string; pieces: string; options: string; available: boolean; featured: boolean; sortOrder: number };
export type Zone = { id: number; name: string; fee: number; estimatedTime: string; active: boolean };
export type Promotion = { id: number; name: string; code: string; percent: number; productId: number | null; startsAt: string; endsAt: string; active: boolean };
export type StoreData = { categories: Category[]; products: Product[]; zones: Zone[]; promotions: Promotion[]; settings: Record<string, string> };
export type CartLine = { productId: number; quantity: number; options: string[] };

export const ALGER_COMMUNES = ["Alger Centre", "Sidi M'Hamed", "El Madania", "Belouizdad", "Bab El Oued", "Bologhine", "Casbah", "Oued Koriche", "Bir Mourad Raïs", "El Biar", "Bouzaréah", "Birkhadem", "El Harrach", "Baraki", "Oued Smar", "Bachdjerrah", "Hussein Dey", "Kouba", "Bourouba", "Dar El Beïda", "Bab Ezzouar", "Ben Aknoun", "Dély Ibrahim", "Hammamet", "Raïs Hamidou", "Djasr Kasentina", "El Mouradia", "Hydra", "Mohammadia", "Bordj El Kiffan", "El Magharia", "Beni Messous", "Les Eucalyptus", "Birtouta", "Tessala El Merdja", "Ouled Chebel", "Sidi Moussa", "Aïn Taya", "Bordj El Bahri", "El Marsa", "H'raoua", "Rouïba", "Réghaïa", "Aïn Benian", "Staouéli", "Zéralda", "Mahelma", "Rahmania", "Souidania", "Chéraga", "Ouled Fayet", "El Achour", "Draria", "Douéra", "Baba Hassen", "Khraïcia", "Saoula"];

export function money(amount: number) { return `${new Intl.NumberFormat("fr-DZ").format(amount)} DA`; }
export function isPromotionActive(p: Promotion, today = new Date().toISOString().slice(0, 10)) {
  return p.active && (!p.startsAt || p.startsAt <= today) && (!p.endsAt || p.endsAt >= today);
}
export function productPrice(product: Product, promos: Promotion[]) {
  const percent = Math.max(0, ...promos.filter(p => isPromotionActive(p) && !p.code && (p.productId === null || p.productId === product.id)).map(p => p.percent));
  return Math.round(product.price * (100 - percent) / 100);
}
export function couponDiscount(lines: CartLine[], products: Product[], promos: Promotion[], code: string) {
  if (!code.trim()) return { discount: 0, promotion: null as Promotion | null };
  const promo = promos.find(p => isPromotionActive(p) && p.code && p.code.toLowerCase() === code.trim().toLowerCase());
  if (!promo) return { discount: 0, promotion: null as Promotion | null };
  const eligible = lines.reduce((sum, line) => {
    const product = products.find(p => p.id === line.productId);
    return sum + (product && (promo.productId === null || promo.productId === product.id) ? productPrice(product, promos) * line.quantity : 0);
  }, 0);
  return { discount: Math.round(eligible * promo.percent / 100), promotion: eligible ? promo : null };
}
