"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, CreditCard, MapPin, Minus, Plus, ShoppingBag, Trash2, Upload, X } from "lucide-react";
import { couponDiscount, money, productPrice, type CartLine, type StoreData } from "@/lib/types";

type Props = { open: boolean; onClose: () => void; data: StoreData; cart: CartLine[]; setCart: React.Dispatch<React.SetStateAction<CartLine[]>> };
export default function Checkout({ open, onClose, data, cart, setCart }: Props) {
  const [stage, setStage] = useState<"cart" | "details" | "review" | "success">("cart");
  const [name, setName] = useState(""); const [phone, setPhone] = useState("");
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery"); const [zoneId, setZoneId] = useState("");
  const [address, setAddress] = useState(""); const [instructions, setInstructions] = useState("");
  const [payment, setPayment] = useState<"cash" | "baridimob">("cash"); const [receipt, setReceipt] = useState<File | null>(null);
  const [code, setCode] = useState(""); const [appliedCode, setAppliedCode] = useState(""); const [codeMessage, setCodeMessage] = useState("");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [orderId, setOrderId] = useState(0); const [finalTotal, setFinalTotal] = useState(0);
  const lines = useMemo(() => cart.map((line, index) => ({ ...line, index, product: data.products.find(p => p.id === line.productId) })).filter(line => line.product), [cart, data.products]);
  const subtotal = lines.reduce((sum, line) => sum + productPrice(line.product!, data.promotions) * line.quantity, 0);
  const coupon = couponDiscount(cart, data.products, data.promotions, appliedCode);
  const zone = data.zones.find(z => String(z.id) === zoneId && z.active);
  const deliveryFee = fulfillment === "delivery" ? (zone?.fee || 0) : 0;
  const total = subtotal - coupon.discount + deliveryFee;
  const unavailable = lines.some(l => !l.product?.available) || lines.length !== cart.length;
  function quantity(index: number, delta: number) { setCart(old => old.map((line, i) => i === index ? { ...line, quantity: Math.max(1, Math.min(20, line.quantity + delta)) } : line)); }
  function remove(index: number) { setCart(old => old.filter((_, i) => i !== index)); }
  function applyCode() {
    const result = couponDiscount(cart, data.products, data.promotions, code);
    if (!code.trim()) { setAppliedCode(""); setCodeMessage(""); return; }
    if (!result.promotion) { setAppliedCode(""); setCodeMessage("Ce code est invalide ou ne s’applique pas à votre panier."); }
    else { setAppliedCode(code.trim()); setCodeMessage("Code appliqué à votre commande."); }
  }
  function review(event: React.FormEvent) {
    event.preventDefault(); setError("");
    if (fulfillment === "delivery" && !zone) { setError("Sélectionnez une commune desservie dans la wilaya d’Alger."); return; }
    if (fulfillment === "delivery" && address.trim().length < 5) { setError("Veuillez renseigner votre adresse détaillée."); return; }
    if (payment === "baridimob" && !receipt) { setError("Ajoutez une capture ou un PDF du reçu BaridiMob."); return; }
    if (receipt && receipt.size > 4 * 1024 * 1024) { setError("Le justificatif ne doit pas dépasser 4 Mo."); return; }
    setStage("review");
  }
  async function confirmOrder() {
    setBusy(true); setError("");
    try {
      const form = new FormData();
      form.append("payload", JSON.stringify({ customerName: name, phone, fulfillment, zoneId: zone ? zone.id : null, address, instructions, paymentMethod: payment, promoCode: appliedCode, expectedTotal: total, items: cart }));
      if (payment === "baridimob" && receipt) form.append("receipt", receipt);
      const response = await fetch("/api/orders", { method: "POST", body: form }); const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Une erreur est survenue.");
      setOrderId(result.id); setFinalTotal(result.total); setCart([]); setStage("success");
    } catch (e) { setError(e instanceof Error ? e.message : "Impossible de valider la commande."); }
    finally { setBusy(false); }
  }
  function close() { onClose(); if (stage === "success") { setStage("cart"); setAppliedCode(""); setCode(""); setReceipt(null); } }
  if (!open) return null;
  return <div className="drawer-layer" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) close(); }}>
    <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Votre commande">
      <div className="drawer-header"><div><span className="eyebrow red">VOTRE COMMANDE <span> / ご注文</span></span><h2>{stage === "success" ? "MERCI !" : stage === "cart" ? "VOTRE PANIER" : stage === "details" ? "VOS COORDONNÉES" : "RÉCAPITULATIF"}</h2></div><button className="icon-btn" onClick={close} aria-label="Fermer le panier"><X size={23} /></button></div>
      {stage !== "success" && <div className="checkout-progress"><span className={stage === "cart" ? "current" : "done"}>01 Panier</span><span className={stage === "details" ? "current" : stage === "review" ? "done" : ""}>02 Informations</span><span className={stage === "review" ? "current" : ""}>03 Confirmation</span></div>}
      {stage === "cart" && <div className="drawer-body cart-body">
        {lines.length === 0 ? <div className="empty-cart"><ShoppingBag size={38} strokeWidth={1.2} /><h3>VOTRE PANIER EST VIDE</h3><p>Une envie de sushi ? Notre carte n’attend que vous.</p><button className="btn btn-red" onClick={close}>DÉCOUVRIR LA CARTE <ArrowRight size={16} /></button></div> : <>
          <div className="cart-lines">{lines.map(line => <div className="cart-line" key={`${line.productId}-${line.index}`}><img src={line.product!.image || "/images/california.jpg"} alt="" /><div className="cart-line-info"><h3>{line.product!.name}</h3><p>{line.product!.pieces}{line.options.length ? ` · ${line.options.join(", ")}` : ""}</p><strong>{money(productPrice(line.product!, data.promotions))}</strong><div className="quantity-control small"><button onClick={() => quantity(line.index, -1)} aria-label="Diminuer la quantité"><Minus size={13}/></button><span>{line.quantity}</span><button onClick={() => quantity(line.index, 1)} aria-label="Augmenter la quantité"><Plus size={13}/></button></div></div><button className="delete-btn" onClick={() => remove(line.index)} aria-label={`Retirer ${line.product!.name}`}><Trash2 size={17}/></button></div>)}</div>
          <div className="coupon"><label htmlFor="coupon">UN CODE PROMO ?</label><div><input id="coupon" value={code} onChange={e => setCode(e.target.value)} placeholder="Votre code" /><button onClick={applyCode}>APPLIQUER</button></div>{codeMessage && <p className={coupon.promotion ? "success-text" : "error-text"}>{codeMessage}</p>}</div>
          {unavailable && <p className="error-text">Un article n’est plus disponible. Retirez-le avant de continuer.</p>}
          <div className="totals"><div><span>Sous-total</span><strong>{money(subtotal)}</strong></div>{coupon.discount > 0 && <div><span>Réduction</span><strong>− {money(coupon.discount)}</strong></div>}<div><span>Livraison</span><span>Calculée à l’étape suivante</span></div><div className="total-final"><span>TOTAL HORS LIVRAISON</span><strong>{money(subtotal - coupon.discount)}</strong></div></div>
          <button className="btn btn-red btn-full" disabled={unavailable} onClick={() => { setError(""); setStage("details"); }}>CONTINUER MA COMMANDE <ArrowRight size={17}/></button><p className="drawer-note">Livraison à Alger ou retrait à emporter</p>
        </>}
      </div>}
      {stage === "details" && <form className="drawer-body details-form" onSubmit={review}>
        <button type="button" className="back-link" onClick={() => setStage("cart")}><ArrowLeft size={15}/> Retour au panier</button>
        <h3>COMMENT SOUHAITEZ-VOUS RECEVOIR VOTRE COMMANDE ?</h3><div className="choice-grid"><button type="button" className={`choice ${fulfillment === "delivery" ? "selected" : ""}`} onClick={() => setFulfillment("delivery")}><span>01</span><strong>Livraison</strong><small>Wilaya d’Alger</small></button><button type="button" className={`choice ${fulfillment === "pickup" ? "selected" : ""}`} onClick={() => setFulfillment("pickup")}><span>02</span><strong>À emporter</strong><small>Alger Centre</small></button></div>
        <div className="field-grid"><label>Nom complet <input required minLength={2} maxLength={140} value={name} onChange={e => setName(e.target.value)} placeholder="Votre nom et prénom" /></label><label>Téléphone <input required type="tel" pattern="[+0-9 () .-]{8,25}" value={phone} onChange={e => setPhone(e.target.value)} placeholder="05 00 00 00 00" /></label></div>
        {fulfillment === "delivery" ? <><label>Commune <select required value={zoneId} onChange={e => setZoneId(e.target.value)}><option value="">Sélectionnez votre commune</option>{data.zones.map(z => <option key={z.id} value={z.id}>{z.name} · {money(z.fee)}</option>)}<option value="unavailable">Ma commune n’est pas dans la liste</option></select></label>{zoneId === "unavailable" && <p className="error-text">Cette commune n’est pas desservie. Livraison disponible uniquement dans les communes proposées de la wilaya d’Alger.</p>}{zone && <p className="inline-hint"><MapPin size={14}/> Livraison à {zone.name} · {money(zone.fee)} · {zone.estimatedTime}</p>}<label>Adresse détaillée <input required minLength={5} maxLength={500} value={address} onChange={e => setAddress(e.target.value)} placeholder="Rue, immeuble, étage…" /></label></> : <p className="pickup-note"><MapPin size={16}/> Retrait : {data.settings.address}</p>}
        <label>Instructions <span className="optional">(facultatif)</span><textarea maxLength={1000} rows={2} value={instructions} onChange={e => setInstructions(e.target.value)} placeholder="Un détail pour faciliter votre commande ?" /></label>
        <h3>MOYEN DE PAIEMENT</h3><div className="payment-choices"><label className={`payment-choice ${payment === "cash" ? "selected" : ""}`}><input type="radio" checked={payment === "cash"} onChange={() => setPayment("cash")} /><span><strong>Espèces</strong><small>{fulfillment === "delivery" ? "À la livraison" : "Au retrait"}</small></span></label><label className={`payment-choice ${payment === "baridimob" ? "selected" : ""}`}><input type="radio" checked={payment === "baridimob"} onChange={() => setPayment("baridimob")} /><span><strong>BaridiMob</strong><small>Virement avec justificatif</small></span></label></div>
        {payment === "baridimob" && <div className="baridi-box"><div className="baridi-heading"><CreditCard size={18}/><strong>PAIEMENT BARIDIMOB</strong></div><p>Montant exact à régler : <b>{money(total)}</b></p><p>{data.settings.baridiName && <>{data.settings.baridiName}<br/></>}{data.settings.baridiAccount ? <>CCP / coordonnées : <strong>{data.settings.baridiAccount}</strong></> : <>Pour obtenir les coordonnées de paiement, contactez-nous au <a href={`tel:${data.settings.phone.replace(/\s/g, "")}`}>{data.settings.phone}</a>.</>}</p>{data.settings.baridiQr && <img className="baridi-qr" src={data.settings.baridiQr} alt="QR code de paiement BaridiMob" />}<p>{data.settings.baridiInstructions}</p><label className="upload-receipt"><Upload size={16}/><span>{receipt ? receipt.name : "Ajouter le justificatif de paiement"}</span><input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setReceipt(e.target.files?.[0] || null)} /></label><small>JPG, PNG, WebP ou PDF · 4 Mo maximum. Le paiement reste en attente de vérification.</small></div>}
        <div className="totals"><div><span>Sous-total</span><strong>{money(subtotal)}</strong></div>{coupon.discount > 0 && <div><span>Réduction</span><strong>− {money(coupon.discount)}</strong></div>}<div><span>Livraison</span><strong>{fulfillment === "pickup" ? "Offerte (retrait)" : zone ? money(deliveryFee) : "À calculer"}</strong></div><div className="total-final"><span>TOTAL</span><strong>{money(total)}</strong></div></div>
        {error && <p className="error-text form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-red btn-full">VÉRIFIER MA COMMANDE <ArrowRight size={17}/></button>
      </form>}
      {stage === "review" && <div className="drawer-body review-body"><button className="back-link" onClick={() => setStage("details")}><ArrowLeft size={15}/> Modifier mes informations</button><p className="review-intro">Un dernier regard avant de nous envoyer votre commande.</p><div className="review-block"><h3>VOS ARTICLES</h3>{lines.map(l => <div className="review-line" key={l.index}><span>{l.quantity} × {l.product!.name}{l.options.length > 0 && <small>{l.options.join(", ")}</small>}</span><strong>{money(productPrice(l.product!, data.promotions) * l.quantity)}</strong></div>)}</div><div className="review-block"><h3>VOS INFORMATIONS</h3><p><strong>{name}</strong><br/>{phone}<br/>{fulfillment === "delivery" ? <>{address}, {zone?.name} · Alger</> : <>À emporter · {data.settings.address}</>}{instructions && <><br/>{instructions}</>}</p><p>Paiement : <strong>{payment === "cash" ? "Espèces" : "BaridiMob — en attente de vérification"}</strong></p></div><div className="totals"><div><span>Sous-total</span><strong>{money(subtotal)}</strong></div>{coupon.discount > 0 && <div><span>Réduction</span><strong>− {money(coupon.discount)}</strong></div>}<div><span>Livraison</span><strong>{money(deliveryFee)}</strong></div><div className="total-final"><span>TOTAL À PAYER</span><strong>{money(total)}</strong></div></div>{payment === "baridimob" && <p className="payment-warning">Le justificatif ne vaut pas confirmation de paiement. Notre équipe le vérifiera avant de confirmer votre commande.</p>}{error && <p className="error-text form-error" role="alert">{error}</p>}<button disabled={busy} onClick={confirmOrder} className="btn btn-red btn-full">{busy ? "ENVOI EN COURS…" : "CONFIRMER LA COMMANDE"} <Check size={17}/></button></div>}
      {stage === "success" && <div className="drawer-body order-success"><CheckCircle2 size={48} strokeWidth={1.4}/><span className="eyebrow red">COMMANDE ENREGISTRÉE</span><h3>À TRÈS VITE !</h3><p>Votre commande <strong>n° {String(orderId).padStart(4, "0")}</strong> d’un montant de <strong>{money(finalTotal)}</strong> a bien été reçue.</p><p>{payment === "baridimob" ? "Votre paiement est en attente de vérification. Notre équipe vous contactera après contrôle du justificatif." : "Notre équipe vous contactera pour confirmer votre commande. Paiement en espèces à la réception."}</p><button className="btn btn-dark" onClick={close}>RETOUR À LA CARTE <ArrowRight size={16}/></button></div>}
    </aside>
  </div>;
}
