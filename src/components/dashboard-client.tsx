"use client";

import { AnimatePresence, motion } from "framer-motion";
import {
  Activity, ArrowDownToLine, ArrowUpRight, AudioLines, Check, ChevronDown, ChevronRight,
  Clock3, Headphones, LogOut, MapPin, Minus, Package, Plus,
  RefreshCw, Search, Send, ShoppingBag, Sparkles, Store, Truck, Volume2, X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { VoiceAssistant } from "@/components/voice-assistant";
import { applyCustomerVoiceCommand, parseCustomerVoiceCommand, type VoiceLocale } from "@/lib/customer-voice-commands";

type Role = "customer" | "shopkeeper" | "distributor";
type User = { id: string; name: string; role: Role };
type Product = { id: string; name: string; category: string; unit: string; aliases: string[]; retail_price: string; wholesale_price: string };
type OrderItem = { productId: string; name: string; quantity: number; unit: string; unitPrice: string };
type Order = { id: string; status: string; fulfillment: string; total_amount: string; created_at: string; store_name?: string; customer_name: string; items: OrderItem[] };
type PurchaseOrder = { id: string; requested_quantity: number; proposed_quantity: number | null; status: string; created_at: string; product_id: string; product_name: string; unit: string; wholesale_price: string; store_name: string; distributor_name: string; tracking_code?: string; delivery_status?: string };
type InventoryRow = { product_id: string; quantity: number; low_stock_threshold: number; store_id?: string; distributor_id?: string };
type Dashboard = { user: User; store: { id: string; name: string; area: string }; distributor: { id: string; name: string; area: string }; products: Product[]; inventory: InventoryRow[]; orders: Order[]; purchaseOrders: PurchaseOrder[]; activity: { id: string; message: string; entity_type: string; created_at: string; display_name: string }[]; syncMode: string; updatedAt: string };
type Dialog = { title: string; message: string; confirmLabel: string; run: () => Promise<void> };
const DEMO_USERS: Array<{ id: string; role: Role; name: string; detail: string }> = [
  { id: "00000000-0000-4000-8000-000000000001", role: "customer", name: "Ananya Rao", detail: "Customer · Jayanagar" },
  { id: "00000000-0000-4000-8000-000000000002", role: "shopkeeper", name: "Ramesh Shetty", detail: "Kirana shopkeeper · Sri Lakshmi Stores" },
  { id: "00000000-0000-4000-8000-000000000003", role: "distributor", name: "Bengaluru Wholesale Team", detail: "Distributor · Bengaluru Wholesale Suppliers" },
];

const money = (value: number | string) => `₹${Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dateLabel = (value: string) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(value));
const statusLabel = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const roleTitle: Record<Role, string> = { customer: "Customer", shopkeeper: "Kirana shopkeeper", distributor: "Distributor" };
async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...options, credentials: "same-origin", headers: { "Content-Type": "application/json", ...options.headers } });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error ?? "Something went wrong. Please try again.");
  return payload as T;
}

export function DashboardClient() {
  const [user, setUser] = useState<User | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [working, setWorking] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">("delivery");
  const [voiceMessage, setVoiceMessage] = useState("");
  const [speechNotice, setSpeechNotice] = useState("");
  const [language, setLanguage] = useState<VoiceLocale>("en-IN");
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [availableQuantity, setAvailableQuantity] = useState<Record<string, number>>({});
  const speechSequence = useRef(0);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    try {
      const result = await api<Dashboard>("/api/dashboard", { cache: "no-store" });
      setDashboard(result);
      setError("");
    } catch (cause) {
      if (!quiet) setError(cause instanceof Error ? cause.message : "Unable to connect to demo data.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => {
    api<{ user: User | null }>("/api/session", { cache: "no-store" })
      .then(({ user: current }) => setUser(current))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user) { setDashboard(null); return; }
    void refresh();
    const timer = window.setInterval(() => void refresh(true), 6000);
    return () => window.clearInterval(timer);
  }, [user, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => () => {
    speechSequence.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const inventoryByProduct = useMemo(() => new Map((dashboard?.inventory ?? []).map((row) => [row.product_id, row])), [dashboard?.inventory]);
  const cartItems = useMemo(() => (dashboard?.products ?? []).filter((product) => cart[product.id]).map((product) => ({ product, quantity: cart[product.id] })), [cart, dashboard?.products]);
  const cartTotal = cartItems.reduce((sum, item) => sum + Number(item.product.retail_price) * item.quantity, 0);

  async function signIn(userId: string) {
    setLoading(true);
    setError("");
    try {
      const result = await api<{ user: User }>("/api/session", { method: "POST", body: JSON.stringify({ userId }) });
      setUser(result.user);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open the demo account.");
      setLoading(false);
    }
  }

  async function signOut() {
    await api("/api/session", { method: "DELETE" }).catch(() => undefined);
    setUser(null);
    setCart({});
    setDashboard(null);
  }

  function ask(title: string, message: string, confirmLabel: string, run: () => Promise<void>) {
    setDialog({ title, message, confirmLabel, run });
  }

  async function confirmDialog() {
    if (!dialog) return;
    setWorking(true);
    try {
      await dialog.run();
      setDialog(null);
    } catch (cause) {
      setToast(cause instanceof Error ? cause.message : "The action could not be completed.");
    } finally {
      setWorking(false);
    }
  }

  async function createOrder() {
    if (!dashboard || cartItems.length === 0) return;
    const requestId = crypto.randomUUID();
    const sentItems = cartItems.map(({ product, quantity }) => ({ productId: product.id, quantity }));
    ask("Confirm your grocery order", `${cartItems.map(({ product, quantity }) => `${quantity} × ${product.name}`).join(" · ")} · ${money(cartTotal)}. Send this order to ${dashboard.store.name}?`, "Place order", async () => {
      const result = await api<{ order: Order }>("/api/orders", { method: "POST", body: JSON.stringify({ requestId, fulfillment, items: sentItems }) });
      setCart({});
      setToast(`Order ${result.order.id.slice(0, 8).toUpperCase()} sent to ${dashboard.store.name}.`);
      await refresh(true);
    });
  }

  function placeCartItem(productId: string, increment: number) {
    setCart((current) => {
      const next = Math.max(0, (current[productId] ?? 0) + increment);
      const updated = { ...current };
      if (next === 0) delete updated[productId]; else updated[productId] = next;
      return updated;
    });
  }

  async function postAction(url: string, body: unknown, success: string) {
    await api(url, { method: url.includes("/api/orders/") || url.includes("/api/purchase-orders/") ? "PATCH" : "POST", body: JSON.stringify(body) });
    setToast(success);
    await refresh(true);
  }

  function updateOrder(order: Order, action: "accept" | "reject") {
    const verb = action === "accept" ? "accept" : "decline";
    ask(`${action === "accept" ? "Accept" : "Decline"} this customer order?`, `This will ${action === "accept" ? "reserve the items from shop inventory" : "notify the customer"}.`, action === "accept" ? "Accept order" : "Decline order", () => postAction(`/api/orders/${order.id}`, { action }, `Order ${order.id.slice(0, 8).toUpperCase()} ${action === "accept" ? "accepted" : "declined"}.`));
  }

  function createPurchaseOrder(product: Product, quantity: number) {
    ask("Send a replenishment request?", `Request ${quantity} ${product.unit}(s) of ${product.name} from ${dashboard?.distributor.name}. You can review their response before any revised quantity is accepted.`, "Send request", () => postAction("/api/purchase-orders", { productId: product.id, quantity }, `${product.name} replenishment request sent.`));
  }

  function updatePurchaseOrder(po: PurchaseOrder, action: string, quantityOverride?: number) {
    let title = "Confirm this transaction?";
    let message = "Review this change before continuing.";
    let label = "Confirm";
    if (action === "confirm") {
      const quantity = quantityOverride ?? availableQuantity[po.id] ?? po.requested_quantity;
      title = quantity < po.requested_quantity ? "Send a revised quantity offer?" : "Confirm available stock?";
      message = quantity < po.requested_quantity ? `Offer ${quantity} ${po.unit}(s) of ${po.product_name} against the ${po.requested_quantity} requested. The shopkeeper must explicitly approve this change.` : `Confirm all ${po.requested_quantity} ${po.unit}(s) of ${po.product_name}.`;
      label = quantity < po.requested_quantity ? "Send offer" : "Confirm stock";
    } else if (action === "approve_revision") {
      title = "Approve the revised quantity?";
      message = `Accept the distributor’s offer of ${po.proposed_quantity} ${po.unit}(s) of ${po.product_name}.`;
      label = "Approve offer";
    } else if (action === "reject_revision") {
      title = "Decline this revised offer?";
      message = `The purchase order for ${po.product_name} will be marked declined.`;
      label = "Decline offer";
    } else if (action === "dispatch") {
      title = "Dispatch this purchase order?";
      message = `Warehouse stock will decrease by ${po.requested_quantity} ${po.unit}(s) of ${po.product_name}.`;
      label = "Dispatch order";
    } else if (action === "receive") {
      title = "Confirm delivery received?";
      message = `${po.requested_quantity} ${po.unit}(s) of ${po.product_name} will be added to ${po.store_name} inventory.`;
      label = "Confirm receipt";
    }
    ask(title, message, label, () => postAction(`/api/purchase-orders/${po.id}`, { action, ...(action === "confirm" ? { availableQuantity: quantityOverride ?? availableQuantity[po.id] ?? po.requested_quantity } : {}) }, `Purchase order ${action.replaceAll("_", " ")} completed.`));
  }

  function parseVoiceText(value: string, _source: "voice" | "text" = "voice") {
    if (!dashboard || !value.trim()) return;
    const products = dashboard.products.map((product) => ({
      ...product,
      available: inventoryByProduct.get(product.id)?.quantity ?? 0,
    }));
    const command = parseCustomerVoiceCommand(value, products);
    const result = applyCustomerVoiceCommand(command, cart, products, language);
    if (result.changed) setCart(result.cart);
    setVoiceMessage(result.response);
    void speakResponse(result.response);
  }

  async function speakResponse(value: string) {
    const sequence = ++speechSequence.current;
    if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
      setSpeechNotice(language === "kn-IN" ? "ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಉತ್ತರ ಲಭ್ಯವಿಲ್ಲ. ಉತ್ತರವನ್ನು ಪಠ್ಯವಾಗಿ ತೋರಿಸಲಾಗಿದೆ." : "Speech output is unavailable in this browser. The response is shown as text.");
      return;
    }

    const synthesis = window.speechSynthesis;
    synthesis.cancel();
    setSpeechNotice("");
    const matchesLanguage = (voice: SpeechSynthesisVoice) => voice.lang.toLowerCase().replace("_", "-") === language.toLowerCase();
    let voice = synthesis.getVoices().find(matchesLanguage);
    if (!voice) {
      await new Promise<void>((resolve) => {
        const onVoicesChanged = () => {
          window.clearTimeout(timeout);
          synthesis.removeEventListener("voiceschanged", onVoicesChanged);
          resolve();
        };
        const timeout = window.setTimeout(() => {
          synthesis.removeEventListener("voiceschanged", onVoicesChanged);
          resolve();
        }, 900);
        synthesis.addEventListener("voiceschanged", onVoicesChanged);
      });
      voice = synthesis.getVoices().find(matchesLanguage);
    }
    if (sequence !== speechSequence.current) return;
    if (!voice) {
      setSpeechNotice(language === "kn-IN" ? "ಈ ಸಾಧನದಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಲಭ್ಯವಿಲ್ಲ. ಉತ್ತರವನ್ನು ಪಠ್ಯವಾಗಿ ತೋರಿಸಲಾಗಿದೆ." : "An English (India) voice is unavailable on this device. The response is shown as text.");
      return;
    }

    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = language;
    utterance.voice = voice;
    utterance.onerror = () => {
      if (sequence === speechSequence.current) setSpeechNotice(language === "kn-IN" ? "ಕನ್ನಡ ಧ್ವನಿ ಉತ್ತರವನ್ನು ಪ್ರಾರಂಭಿಸಲಾಗಲಿಲ್ಲ. ಉತ್ತರವನ್ನು ಪಠ್ಯವಾಗಿ ತೋರಿಸಲಾಗಿದೆ." : "Speech playback could not start. The response is shown as text.");
    };
    synthesis.speak(utterance);
  }

  if (loading && !user) return <div className="splash"><div className="splash-mark">ಬ</div><span>Starting demo mode…</span></div>;
  if (!user) return <LoginScreen onSelect={signIn} error={error} />;
  if (!dashboard) return <div className="splash"><div className="splash-mark">ಬ</div><span>{error || "Connecting to the local demo database…"}</span><button className="button button-secondary" onClick={() => void refresh()}>Retry</button></div>;

  return (
    <div className="app-frame">
      <aside className="sidebar">
        <a className="brand" href="#top"><span className="brand-mark">ಬ</span><span>bolovyapaari<small>LOCAL COMMERCE NETWORK</small></span></a>
        <div className="workspace-label">WORKSPACE</div>
        <div className="role-chip"><span className={`role-dot ${user.role}`} />{roleTitle[user.role]}<ChevronDown size={14} /></div>
        <nav className="side-nav" aria-label="Main navigation">
          {user.role === "customer" ? <>
            <a className="side-link active" href="#catalogue"><ShoppingBag size={17} /> Shop groceries</a>
            <a className="side-link" href="#categories"><Package size={17} /> Categories</a>
            <a className="side-link" href="#basket"><ShoppingBag size={17} /> Your basket</a>
            <a className="side-link" href="#orders"><Clock3 size={17} /> My orders</a>
            <a className="side-link" href="#activity"><Activity size={17} /> Store activity</a>
          </> : <>
            <a className="side-link active" href="#top"><Activity size={17} /> Overview</a>
            <a className="side-link" href="#orders"><ShoppingBag size={17} /> Orders</a>
            <a className="side-link" href={user.role === "distributor" ? "#catalogue" : "#inventory"}><Package size={17} /> {user.role === "distributor" ? "Wholesale catalogue" : "Inventory"}</a>
            <a className="side-link" href="#activity"><Clock3 size={17} /> Activity</a>
          </>}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-info"><span className="pulse-dot" /> Demo mode is on <small>Local data · no live payments</small></div>
          <div className="user-mini"><div className="avatar">{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div className="user-mini-copy"><strong>{user.name}</strong><span>{roleTitle[user.role]}</span></div><button className="icon-button" aria-label="Sign out" onClick={() => void signOut()}><LogOut size={16} /></button></div>
        </div>
      </aside>

      <div className="main-column" id="top">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark">ಬ</span> bolovyapaari</div>
          <div className="topbar-location"><MapPin size={15} /><span>{dashboard.store.area}</span><ChevronDown size={13} /></div>
          {user.role === "customer" && <label className="store-search"><Search size={17} /><input aria-label="Search groceries" placeholder="Search milk, bread, rice…" value={catalogueSearch} onChange={(event) => setCatalogueSearch(event.target.value)} />{catalogueSearch && <button type="button" aria-label="Clear search" onClick={() => setCatalogueSearch("")}><X size={15} /></button>}</label>}
          <div className="topbar-actions"><span className="sync-pill"><span className="pulse-dot" /> Live demo sync</span><button className="icon-button refresh-button" aria-label="Refresh dashboard" onClick={() => void refresh()}><RefreshCw size={16} /></button><button className="icon-button mobile-signout" aria-label="Sign out" onClick={() => void signOut()}><LogOut size={15} /></button><div className="avatar top-avatar">{user.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div></div>
        </header>

        <main className="content-area">
          {user.role !== "customer" && <div className="page-heading"><div><div className="eyebrow">{new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</div><h1>{user.role === "shopkeeper" ? `Good day, ${user.name.split(" ")[0]}` : `Welcome, ${user.name.split(" ")[0]}`}</h1><p>{user.role === "shopkeeper" ? "Here’s how your shop is doing today." : "A clear view of today’s retailer supply."}</p></div><div className="heading-tools"><span className="demo-tag"><Sparkles size={13} /> DEMO ENVIRONMENT</span><button className="button button-light" onClick={() => void refresh()}><RefreshCw size={15} /> Refresh</button></div></div>}
          <AnimatePresence>{toast && <motion.div className="toast" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}><Check size={16} />{toast}</motion.div>}</AnimatePresence>
          {error && <div className="inline-error"><X size={16} />{error}<button onClick={() => void refresh()}>Retry</button></div>}
          {user.role === "customer" ? <CustomerDashboard dashboard={dashboard} inventoryByProduct={inventoryByProduct} cart={cart} cartItems={cartItems} cartTotal={cartTotal} fulfillment={fulfillment} voiceMessage={voiceMessage} speechNotice={speechNotice} language={language} catalogueSearch={catalogueSearch} setLanguage={setLanguage} setFulfillment={setFulfillment} placeCartItem={placeCartItem} parseVoiceText={parseVoiceText} onClearVoice={() => { speechSequence.current += 1; if ("speechSynthesis" in window) window.speechSynthesis.cancel(); setVoiceMessage(""); setSpeechNotice(""); }} createOrder={createOrder} /> : user.role === "shopkeeper" ? <ShopkeeperDashboard dashboard={dashboard} inventoryByProduct={inventoryByProduct} updateOrder={updateOrder} createPurchaseOrder={createPurchaseOrder} updatePurchaseOrder={updatePurchaseOrder} /> : <DistributorDashboard dashboard={dashboard} inventoryByProduct={inventoryByProduct} availableQuantity={availableQuantity} setAvailableQuantity={setAvailableQuantity} updatePurchaseOrder={updatePurchaseOrder} />}
        </main>
        <footer className="app-footer"><span>Local demo sync active</span><span>Updates every 6 seconds</span><span>Last refresh {dateLabel(dashboard.updatedAt)}</span></footer>
      </div>

      <AnimatePresence>
        {dialog && <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget && !working) setDialog(null); }}>
          <motion.section className="confirm-modal" initial={{ opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }} role="dialog" aria-modal="true" aria-labelledby="confirm-title">
            <button className="modal-close icon-button" aria-label="Close" disabled={working} onClick={() => setDialog(null)}><X size={18} /></button><div className="modal-symbol"><Headphones size={21} /></div><p className="eyebrow">PLEASE CONFIRM</p><h2 id="confirm-title">{dialog.title}</h2><p>{dialog.message}</p><div className="modal-actions"><button className="button button-light" disabled={working} onClick={() => setDialog(null)}>Go back</button><button className="button button-primary" disabled={working} onClick={() => void confirmDialog()}>{working ? <span className="spinner" /> : <Check size={16} />}{working ? "Working…" : dialog.confirmLabel}</button></div>
          </motion.section>
        </motion.div>}
      </AnimatePresence>
    </div>
  );
}

function LoginScreen({ onSelect, error }: { onSelect: (userId: string) => void; error: string }) {
  return <main className="login-shell"><div className="login-orb orb-a" /><div className="login-orb orb-b" /><section className="login-content"><a className="brand login-brand" href="#"><span className="brand-mark">ಬ</span><span>bolovyapaari<small>VOICE-FIRST LOCAL COMMERCE</small></span></a><div className="login-kicker"><span className="pulse-dot" /> BUILT FOR BHARAT’S NEIGHBOURHOOD SHOPS</div><h1>Good business<br /><span>starts with a hello.</span></h1><p className="login-subtitle">A voice-first commerce network connecting local shoppers, kirana stores and distributors.</p><div className="role-picker-head"><div><h2>Enter the demo</h2><p>Choose a role to explore the shared transaction.</p></div><span className="demo-tag"><Sparkles size={13} /> NO SETUP NEEDED</span></div><div className="role-cards">{DEMO_USERS.map((account, index) => <motion.button key={account.id} className="role-card" onClick={() => onSelect(account.id)} whileHover={{ y: -3 }} whileTap={{ scale: .99 }}><div className={`role-card-icon role-color-${account.role}`}>{index === 0 ? <ShoppingBag size={21} /> : index === 1 ? <Store size={21} /> : <Truck size={21} />}</div><span className="role-card-text"><strong>{account.name}</strong><small>{account.detail}</small></span><ChevronRight size={18} className="role-chevron" /></motion.button>)}</div>{error && <div className="inline-error login-error"><X size={16} />{error}</div>}<div className="login-note"><Check size={15} /> Local PostgreSQL demo · Sample accounts · No external API keys</div></section><footer className="login-footer">Made for the people who keep neighbourhoods running <span>·</span> India</footer></main>;
}

function CustomerDashboard({ dashboard, inventoryByProduct, cart, cartItems, cartTotal, fulfillment, voiceMessage, speechNotice, language, catalogueSearch, setLanguage, setFulfillment, placeCartItem, parseVoiceText, onClearVoice, createOrder }: {
  dashboard: Dashboard; inventoryByProduct: Map<string, InventoryRow>; cart: Record<string, number>; cartItems: Array<{ product: Product; quantity: number }>; cartTotal: number; fulfillment: "delivery" | "pickup"; voiceMessage: string; speechNotice: string; language: VoiceLocale; catalogueSearch: string;
  setLanguage: (value: VoiceLocale) => void; setFulfillment: (value: "delivery" | "pickup") => void; placeCartItem: (productId: string, increment: number) => void; parseVoiceText: (value: string, source?: "voice" | "text") => void; onClearVoice: () => void; createOrder: () => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState("All groceries");
  const categories = useMemo(() => ["All groceries", ...new Set(dashboard.products.map((product) => product.category))], [dashboard.products]);
  const visibleProducts = useMemo(() => dashboard.products.filter((product) => {
    const categoryMatches = selectedCategory === "All groceries" || product.category === selectedCategory;
    const query = catalogueSearch.trim().toLocaleLowerCase("en-IN");
    const searchMatches = !query || [product.name, product.category, product.unit, ...product.aliases].some((value) => value.toLocaleLowerCase("en-IN").includes(query));
    return categoryMatches && searchMatches;
  }), [catalogueSearch, dashboard.products, selectedCategory]);
  const heroProducts = dashboard.products.slice(0, 3);

  return <>
    <section className="storefront-hero" aria-labelledby="storefront-title">
      <div className="storefront-hero-copy">
        <span className="storefront-kicker"><span className="live-spark" /> YOUR NEIGHBOURHOOD KIRANA</span>
        <h1 id="storefront-title">Fresh essentials.<br /><em>Closer to home.</em></h1>
        <p>Shop what’s available today from <strong>{dashboard.store.name}</strong>. Clear prices, local stock, and a basket you can review before ordering.</p>
        <a className="button button-primary storefront-cta" href="#catalogue">Explore groceries <ChevronRight size={16} /></a>
        <div className="storefront-hero-note"><MapPin size={14} /> Serving {dashboard.store.area}</div>
      </div>
      <div className="storefront-hero-visual" aria-label="Products from the live catalogue">
        <div className="storefront-sun" />
        <div className="storefront-basket"><span className="basket-handle" /><div className="basket-products">{heroProducts.map((product) => <div className="basket-product" key={product.id}>{productIcon(product.id)}</div>)}</div><div className="basket-body"><span>LOCAL<br />FRESH</span></div></div>
        <div className="hero-product-tag"><span>FROM YOUR STORE</span><strong>{dashboard.products.length} catalogue items</strong></div>
      </div>
    </section>

    <div className="storefront-voice-wrap" id="voice-order">
      <VoiceAssistant variant="customer" title="Ask your kirana for groceries" description="Speak in English or Kannada and I’ll build your basket. You’ll review everything before ordering." placeholder="Try “Add one litre milk”" feedback={voiceMessage} speechNotice={speechNotice} language={language} onLanguageChange={setLanguage} onClear={onClearVoice} onSubmit={parseVoiceText} />
    </div>

    <section className="storefront-categories" id="categories" aria-label="Browse grocery categories">
      <div className="storefront-section-heading"><div><span className="section-kicker">SHOP BY CATEGORY</span><h2>What are you looking for?</h2></div><span className="subtle-label">{dashboard.products.length} products from this store</span></div>
      <div className="category-rail">{categories.map((category) => {
        const categoryProducts = category === "All groceries" ? dashboard.products : dashboard.products.filter((product) => product.category === category);
        const active = selectedCategory === category;
        return <button type="button" className={`category-tile ${active ? "is-selected" : ""}`} key={category} aria-pressed={active} onClick={() => setSelectedCategory(category)}>
          <span className="category-art">{category === "All groceries" ? <ShoppingBag size={23} /> : productIcon(categoryProducts[0]?.id ?? "")}</span>
          <strong>{category}</strong><small>{categoryProducts.length} {categoryProducts.length === 1 ? "item" : "items"}</small>
        </button>;
      })}</div>
    </section>

    <div className="storefront-shopping-layout"><section className="section-block storefront-catalogue" id="catalogue">
      <div className="storefront-section-heading"><div><span className="section-kicker">{selectedCategory === "All groceries" ? "TODAY AT YOUR KIRANA" : selectedCategory.toUpperCase()}</span><h2>{catalogueSearch ? `Results for “${catalogueSearch}”` : selectedCategory === "All groceries" ? "Everyday groceries" : `Shop ${selectedCategory.toLowerCase()}`}</h2></div><span className="subtle-label">{visibleProducts.length} available {visibleProducts.length === 1 ? "item" : "items"}</span></div>
      {visibleProducts.length ? <div className="product-grid">{visibleProducts.map((product, index) => { const stock = inventoryByProduct.get(product.id)?.quantity ?? 0; return <motion.article className="product-card" key={product.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index * .025, .2) }} whileHover={{ y: -3 }}><div className={`product-art art-${product.category.toLowerCase().replace(/[^a-z]/g, "-")}`}>{productIcon(product.id)}<span className={`stock-pill ${stock < 1 ? "is-out" : ""}`}><i />{stock > 0 ? `${stock} in stock` : "Sold out"}</span></div><div className="product-info"><span className="product-category">{product.category}</span><strong title={product.name}>{product.name}</strong><span className="product-meta">{money(product.retail_price)} <small>/ {product.unit}</small></span></div><div className="product-add">{cart[product.id] ? <div className="quantity-control"><button aria-label={`Remove one ${product.name}`} onClick={() => placeCartItem(product.id, -1)}><Minus size={13} /></button><b>{cart[product.id]}</b><button aria-label={`Add one ${product.name}`} disabled={stock <= cart[product.id]} onClick={() => placeCartItem(product.id, 1)}><Plus size={13} /></button></div> : <button className="add-button" onClick={() => placeCartItem(product.id, 1)} disabled={stock < 1}><Plus size={15} /> Add to basket</button>}</div></motion.article>; })}</div> : <div className="storefront-empty-results"><Search size={22} /><strong>No groceries match that search.</strong><span>Try another product name or choose a different category.</span><button type="button" className="button button-light" onClick={() => { setSelectedCategory("All groceries"); }}>Show all groceries</button></div>}
    </section>
      <aside className="cart-card" id="basket"><div className="cart-head"><div className="cart-icon"><ShoppingBag size={18} /></div><div><h2>Your basket</h2><p>{cartItems.length ? `${cartItems.reduce((sum, item) => sum + item.quantity, 0)} items selected` : "Ready when you are"}</p></div><span className="cart-count">{cartItems.reduce((sum, item) => sum + item.quantity, 0)}</span></div>{cartItems.length ? <><div className="cart-items">{cartItems.map(({ product, quantity }) => <div className="cart-row" key={product.id}><div><strong>{product.name}</strong><span>{quantity} × {money(product.retail_price)}</span></div><strong>{money(quantity * Number(product.retail_price))}</strong></div>)}</div><div className="cart-total"><span>Estimated total</span><strong>{money(cartTotal)}</strong></div><div className="fulfillment-picker"><button className={fulfillment === "delivery" ? "selected" : ""} onClick={() => setFulfillment("delivery")}><Truck size={15} /><span>Delivery</span></button><button className={fulfillment === "pickup" ? "selected" : ""} onClick={() => setFulfillment("pickup")}><Store size={15} /><span>Pickup</span></button></div><button className="button button-primary place-order" onClick={createOrder}>Review & place order <ChevronRight size={16} /></button><span className="cart-note"><Check size={12} /> Nothing is ordered until you confirm</span></> : <div className="empty-cart"><div className="empty-cart-art"><ShoppingBag size={22} /></div><p>Your basket is empty</p><span>Add a few essentials and they’ll appear here.</span></div>}</aside>
    </div>
    <div className="section-block order-history" id="orders"><div className="section-heading"><div><span className="section-kicker">YOUR ORDERS</span><h2>Order activity</h2></div><span className="subtle-label">Shared with {dashboard.store.name}</span></div>{dashboard.orders.length ? <div className="customer-orders-list">{dashboard.orders.map((order) => <OrderCard key={order.id} order={order} />)}</div> : <div className="empty-state"><ShoppingBag size={20} /><span>Your confirmed orders will show up here.</span></div>}</div>
    <ActivityFeed items={dashboard.activity} />
  </>;
}

function BusinessAssistant({ role, dashboard, inventoryByProduct, onPurchase, onOffer }: { role: "shopkeeper" | "distributor"; dashboard: Dashboard; inventoryByProduct: Map<string, InventoryRow>; onPurchase?: (product: Product, quantity: number) => void; onOffer: (po: PurchaseOrder, action: string, quantity?: number) => void }) {
  const [answer, setAnswer] = useState(role === "shopkeeper" ? "Ask about today’s orders or low stock. This local assistant reads the shared demo data." : "Ask about pending retailer orders or offer an available quantity. This local assistant reads the shared demo data.");
  const [replySequence, setReplySequence] = useState(0);
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, ondhu: 1, ondu: 1, eradu: 2, muru: 3, mooru: 3, naalku: 4, aidu: 5 };

  useEffect(() => {
    if (!replySequence || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(answer);
    utterance.lang = "en-IN";
    window.speechSynthesis.speak(utterance);
  }, [answer, replySequence]);

  function answerQuery(value: string) {
    const normalized = value.toLowerCase();
    setReplySequence((current) => current + 1);
    if (role === "shopkeeper") {
      if (/\b(low stock|inventory|stock levels?|what should i reorder)\b/.test(normalized)) {
        const low = dashboard.products.filter((product) => {
          const row = inventoryByProduct.get(product.id);
          return (row?.quantity ?? 0) <= (row?.low_stock_threshold ?? 0);
        });
        setAnswer(low.length ? `Low stock: ${low.map((product) => `${product.name} (${inventoryByProduct.get(product.id)?.quantity ?? 0} ${product.unit})`).join(", ")}. Use Reorder beside an item to prepare a supplier request for your approval.` : "Your store inventory is above each low-stock threshold. No items need reordering right now.");
        return;
      }
      const product = dashboard.products.find((item) => [item.name.toLowerCase(), ...item.aliases.map((alias) => alias.toLowerCase())].some((alias) => normalized.includes(alias)));
      if (/\b(order|buy|request|need|want|reorder|restock|purchase)\b/.test(normalized) && product) {
        const alias = [product.name.toLowerCase(), ...product.aliases.map((item) => item.toLowerCase())].find((item) => normalized.includes(item))!;
        const before = normalized.slice(0, normalized.indexOf(alias)).trim().split(/\s+/);
        const token = [...before].reverse().find((part) => /^\d+$/.test(part) || words[part]);
        const quantity = token ? Number(token) || words[token] : 0;
        if (!quantity) { setAnswer(`How many ${product.unit}(s) of ${product.name} should I request?`); return; }
        onPurchase?.(product, Math.min(1000, quantity));
        setAnswer(`I prepared a request for ${quantity} ${product.unit}(s) of ${product.name}. Review the confirmation before it is sent.`);
        return;
      }
      if (/\b(business|today|sales|orders)\b/.test(normalized)) {
        const pending = dashboard.orders.filter((order) => order.status === "pending").length;
        const accepted = dashboard.orders.filter((order) => ["accepted", "ready", "completed"].includes(order.status)).length;
        const sales = dashboard.orders.filter((order) => ["accepted", "ready", "completed"].includes(order.status)).reduce((sum, order) => sum + Number(order.total_amount), 0);
        setAnswer(`Today: ${dashboard.orders.length} customer order(s), ${accepted} accepted and ${pending} pending. Accepted order value is ${money(sales)}.`);
        return;
      }
      setAnswer("I can summarize today’s business, find low-stock products, or prepare a supplier request. Try “What should I reorder?”");
      return;
    }

    const pending = dashboard.purchaseOrders.filter((po) => po.status === "pending");
    if (/\b(offer|propose)\b/.test(normalized)) {
      const amountToken = normalized.match(/\b(\d+)\b/)?.[1];
      const quantity = amountToken ? Number(amountToken) : 0;
      const matching = pending.filter((po) => normalized.includes(po.product_name.toLowerCase()) || po.id.toLowerCase().includes(normalized));
      const target = matching.length === 1 ? matching[0] : pending.length === 1 ? pending[0] : undefined;
      if (!quantity || !target) { setAnswer("Tell me the available quantity and product, or choose a purchase order below. I’ll show a confirmation before sending any offer."); return; }
      if (quantity < 1 || quantity > (inventoryByProduct.get(target.product_id)?.quantity ?? 0)) { setAnswer(`That quantity is above warehouse stock. ${inventoryByProduct.get(target.product_id)?.quantity ?? 0} ${target.unit}(s) are available.`); return; }
      onOffer(target, "confirm", quantity);
      setAnswer(`I prepared an offer of ${quantity} ${target.unit}(s) of ${target.product_name}. The shopkeeper must approve any changed quantity.`);
      return;
    }
    if (/\b(store|order|pending|today|retailer)\b/.test(normalized)) {
      if (!pending.length) { setAnswer("There are no pending retailer purchase orders right now."); return; }
      setAnswer(`${pending.length} retailer order(s) are waiting for your response. ${pending.slice(0, 3).map((po) => `${po.store_name}: ${po.requested_quantity} ${po.unit}(s) ${po.product_name}; ${inventoryByProduct.get(po.product_id)?.quantity ?? 0} available`).join(". ")}.`);
      return;
    }
    setAnswer("I can show pending retailer orders or prepare an available-quantity offer. Try “Show today’s pending orders.”");
  }

  const example = role === "shopkeeper" ? "What should I reorder?" : "Show today’s pending orders";
  return <section className="business-assistant"><div className="assistant-top"><div className="assistant-icon"><Sparkles size={16} /></div><div><strong>Voice assistant</strong><span>LOCAL DEMO ASSISTANT · DATA-DRIVEN RESPONSES</span></div><span className="assistant-local">DEMO</span></div><div className="assistant-answer"><AudioLines size={15} /><p>{answer}</p></div><VoiceAssistant variant="compact" title={role === "shopkeeper" ? "Ask about your store" : "Ask about retailer orders"} description="Speak in English or Kannada, or type your request." placeholder={role === "shopkeeper" ? "Ask about sales, stock or a supplier order…" : "Ask about retailer orders or available stock…"} feedback="Your request is routed through this role’s existing assistant." onSubmit={(value) => answerQuery(value)} /><div className="assistant-examples"><span>TRY</span><button onClick={() => answerQuery(example)}>{example}</button>{role === "shopkeeper" && <button onClick={() => answerQuery("How is my business doing today?")}>How is business today?</button>}</div></section>;
}

function ShopkeeperDashboard({ dashboard, inventoryByProduct, updateOrder, createPurchaseOrder, updatePurchaseOrder }: { dashboard: Dashboard; inventoryByProduct: Map<string, InventoryRow>; updateOrder: (order: Order, action: "accept" | "reject") => void; createPurchaseOrder: (product: Product, quantity: number) => void; updatePurchaseOrder: (po: PurchaseOrder, action: string, quantity?: number) => void }) {
  const pendingOrders = dashboard.orders.filter((order) => order.status === "pending");
  const lowStock = dashboard.products.filter((product) => (inventoryByProduct.get(product.id)?.quantity ?? 0) <= (inventoryByProduct.get(product.id)?.low_stock_threshold ?? 0));
  const sales = dashboard.orders.filter((order) => ["accepted", "ready", "completed"].includes(order.status)).reduce((sum, order) => sum + Number(order.total_amount), 0);
  return <>
    <section className="metric-grid"><Metric icon={<ShoppingBag size={18} />} label="Orders today" value={String(dashboard.orders.length)} detail={`${pendingOrders.length} need your attention`} tone="green" /><Metric icon={<ArrowUpRight size={18} />} label="Sales today" value={money(sales)} detail="Accepted customer orders" tone="gold" /><Metric icon={<Package size={18} />} label="Low stock" value={String(lowStock.length)} detail={lowStock.length ? "Items to replenish" : "Stock levels look good"} tone="peach" /><Metric icon={<Clock3 size={18} />} label="Pending orders" value={String(pendingOrders.length)} detail="Customer requests" tone="blue" /></section>
    <BusinessAssistant role="shopkeeper" dashboard={dashboard} inventoryByProduct={inventoryByProduct} onPurchase={createPurchaseOrder} onOffer={updatePurchaseOrder} />
    <section className="section-block" id="orders"><div className="section-heading"><div><span className="section-kicker">CUSTOMER ORDERS</span><h2>Orders at your counter</h2></div><span className="live-small"><i /> LIVE UPDATES</span></div>{dashboard.orders.length ? <div className="order-list">{dashboard.orders.map((order) => <div className="business-order" key={order.id}><div className="order-topline"><div className="customer-avatar">{order.customer_name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</div><div className="order-person"><strong>{order.customer_name}</strong><span><Clock3 size={12} /> {dateLabel(order.created_at)}</span></div><StatusPill status={order.status} /><span className="order-amount">{money(order.total_amount)}</span></div><div className="order-items-line">{order.items.map((item) => `${item.quantity} ${item.unit} ${item.name}`).join(" · ")}<span> · {statusLabel(order.fulfillment)}</span></div>{order.status === "pending" && <div className="order-actions"><button className="button button-light button-small" onClick={() => updateOrder(order, "reject")}><X size={14} /> Decline</button><button className="button button-primary button-small" onClick={() => updateOrder(order, "accept")}><Check size={14} /> Accept order</button></div>}</div>)}</div> : <div className="empty-state"><ShoppingBag size={20} /><span>New customer requests will appear here.</span></div>}</section>
    <div className="business-lower"><section className="section-block" id="inventory"><div className="section-heading"><div><span className="section-kicker">STORE STOCK</span><h2>Inventory at a glance</h2></div><span className="subtle-label">{dashboard.products.length} products</span></div><div className="inventory-list">{dashboard.products.map((product) => { const row = inventoryByProduct.get(product.id); const qty = row?.quantity ?? 0; const low = qty <= (row?.low_stock_threshold ?? 0); return <div className="inventory-row" key={product.id}><div className={`inventory-product-icon tint-${product.id}`}><Package size={16} /></div><div className="inventory-product"><strong>{product.name}</strong><span>{product.category}</span></div><div className="inventory-quantity"><strong className={low ? "quantity-low" : ""}>{qty}</strong><span>{product.unit}s</span></div>{low ? <button className="reorder-button" onClick={() => createPurchaseOrder(product, Math.max(25, (row?.low_stock_threshold ?? 10) * 5))}><ArrowDownToLine size={14} /> Reorder</button> : <span className="stock-good"><i /> Healthy</span>}</div>; })}</div></section>
      <section className="section-block supplier-block"><div className="section-heading"><div><span className="section-kicker">SUPPLIER NETWORK</span><h2>Purchase orders</h2></div><div className="supplier-mark"><Truck size={17} /></div></div><p className="supplier-name">{dashboard.distributor.name}</p><p className="supplier-area"><MapPin size={13} /> {dashboard.distributor.area}</p>{dashboard.purchaseOrders.length ? <div className="po-list">{dashboard.purchaseOrders.map((po) => <PurchaseOrderCard key={po.id} po={po} role="shopkeeper" inventory={inventoryByProduct.get(po.product_id)?.quantity ?? 0} update={updatePurchaseOrder} />)}</div> : <div className="supplier-empty"><div><Truck size={21} /></div><strong>No open purchase orders</strong><span>Low stock products can be replenished from your supplier.</span></div>}</section></div>
    <ActivityFeed items={dashboard.activity} />
  </>;
}

function DistributorDashboard({ dashboard, inventoryByProduct, availableQuantity, setAvailableQuantity, updatePurchaseOrder }: { dashboard: Dashboard; inventoryByProduct: Map<string, InventoryRow>; availableQuantity: Record<string, number>; setAvailableQuantity: (update: (current: Record<string, number>) => Record<string, number>) => void; updatePurchaseOrder: (po: PurchaseOrder, action: string, quantity?: number) => void }) {
  const pending = dashboard.purchaseOrders.filter((po) => po.status === "pending");
  const dispatches = dashboard.purchaseOrders.filter((po) => po.status === "dispatched");
  const wholesaleValue = pending.reduce((sum, po) => sum + po.requested_quantity * Number(po.wholesale_price), 0);
  return <>
    <section className="metric-grid"><Metric icon={<ShoppingBag size={18} />} label="Retailer orders" value={String(dashboard.purchaseOrders.length)} detail="Across today’s supply" tone="green" /><Metric icon={<Clock3 size={18} />} label="Awaiting response" value={String(pending.length)} detail="Review availability" tone="gold" /><Metric icon={<Truck size={18} />} label="In dispatch" value={String(dispatches.length)} detail="Retailer deliveries" tone="blue" /><Metric icon={<ArrowUpRight size={18} />} label="Pending wholesale" value={money(wholesaleValue)} detail="Based on requested quantities" tone="peach" /></section>
    <BusinessAssistant role="distributor" dashboard={dashboard} inventoryByProduct={inventoryByProduct} onOffer={updatePurchaseOrder} />
    <section className="section-block" id="orders"><div className="section-heading"><div><span className="section-kicker">RETAILER SUPPLY</span><h2>Today’s purchase orders</h2></div><span className="live-small"><i /> LIVE UPDATES</span></div>{dashboard.purchaseOrders.length ? <div className="order-list">{dashboard.purchaseOrders.map((po) => <PurchaseOrderCard key={po.id} po={po} role="distributor" inventory={inventoryByProduct.get(po.product_id)?.quantity ?? 0} available={availableQuantity[po.id]} setAvailable={(quantity) => setAvailableQuantity((current) => ({ ...current, [po.id]: quantity }))} update={updatePurchaseOrder} />)}</div> : <div className="empty-state"><Truck size={20} /><span>Retailer replenishment requests will appear here.</span></div>}</section>
    <section className="section-block warehouse-block" id="catalogue"><div className="section-heading"><div><span className="section-kicker">WAREHOUSE</span><h2>Wholesale catalogue</h2></div><span className="subtle-label">{dashboard.products.length} products</span></div><div className="warehouse-grid">{dashboard.products.map((product) => { const qty = inventoryByProduct.get(product.id)?.quantity ?? 0; return <div className="warehouse-card" key={product.id}><div className={`warehouse-icon tint-${product.id}`}><Package size={16} /></div><div className="warehouse-product"><strong>{product.name}</strong><span>{money(product.wholesale_price)} / {product.unit}</span></div><div className="warehouse-stock"><b>{qty}</b><span>in stock</span></div></div>; })}</div></section>
    <ActivityFeed items={dashboard.activity} />
  </>;
}

function PurchaseOrderCard({ po, role, inventory, available, setAvailable, update }: { po: PurchaseOrder; role: Role; inventory: number; available?: number; setAvailable?: (quantity: number) => void; update: (po: PurchaseOrder, action: string) => void }) {
  const offered = available ?? Math.min(po.requested_quantity, inventory);
  return <article className="po-card"><div className="po-heading"><div className="po-product-icon"><Package size={15} /></div><div className="po-product-copy"><strong>{po.product_name}</strong><span>{po.store_name} <i>·</i> {dateLabel(po.created_at)}</span></div><StatusPill status={po.status} /></div><div className="po-details"><div><span>Requested</span><strong>{po.requested_quantity} <small>{po.unit}</small></strong></div><div><span>Wholesale</span><strong>{money(po.wholesale_price)} <small>/ {po.unit}</small></strong></div><div><span>Order value</span><strong>{money(po.requested_quantity * Number(po.wholesale_price))}</strong></div></div>
    {po.status === "revision_pending" && <div className="revision-note"><Sparkles size={14} /><span>Supplier offered <strong>{po.proposed_quantity} {po.unit}</strong>. Your approval is required to revise this order.</span></div>}
    {po.status === "dispatched" && <div className="tracking-note"><Truck size={14} /><span>Tracking <strong>{po.tracking_code ?? "In transit"}</strong> · {po.requested_quantity} {po.unit} on the way</span></div>}
    {role === "distributor" && po.status === "pending" && <div className="po-action-row"><label>Available to offer <span className="available-stock">{inventory} in warehouse</span></label><div className="offer-control"><button aria-label="Decrease available quantity" onClick={() => setAvailable?.(Math.max(1, offered - 1))}><Minus size={13} /></button><input aria-label="Available offer quantity" type="number" min={1} max={inventory} value={offered} onChange={(event) => setAvailable?.(Math.max(1, Math.min(inventory, Number(event.target.value) || 1)))} /><span>{po.unit}</span><button aria-label="Increase available quantity" disabled={offered >= inventory} onClick={() => setAvailable?.(Math.min(inventory, offered + 1))}><Plus size={13} /></button></div><button className="button button-primary button-small" disabled={inventory < 1} onClick={() => update(po, "confirm")}>{offered < po.requested_quantity ? "Offer quantity" : "Confirm stock"} <ChevronRight size={14} /></button></div>}
    {role === "shopkeeper" && po.status === "revision_pending" && <div className="po-action-row"><span className="approval-label">Review distributor offer</span><button className="button button-light button-small" onClick={() => update(po, "reject_revision")}><X size={14} /> Decline</button><button className="button button-primary button-small" onClick={() => update(po, "approve_revision")}><Check size={14} /> Approve {po.proposed_quantity}</button></div>}
    {role === "distributor" && po.status === "confirmed" && <div className="po-action-row"><span className="approval-label"><Check size={14} /> Confirmed for dispatch</span><button className="button button-primary button-small" onClick={() => update(po, "dispatch")}><Truck size={14} /> Dispatch order</button></div>}
    {role === "shopkeeper" && po.status === "dispatched" && <div className="po-action-row"><span className="approval-label"><Truck size={14} /> Delivery in transit</span><button className="button button-primary button-small" onClick={() => update(po, "receive")}><Check size={14} /> Confirm receipt</button></div>}
    {po.status === "received" && <div className="received-note"><Check size={14} /> Delivery received · inventory updated</div>}
  </article>;
}

function OrderCard({ order }: { order: Order }) {
  return <article className="customer-order-card"><div className="order-icon"><ShoppingBag size={16} /></div><div className="customer-order-content"><div className="customer-order-title"><strong>Order {order.id.slice(0, 8).toUpperCase()}</strong><StatusPill status={order.status} /><span>{dateLabel(order.created_at)}</span></div><div className="customer-order-items">{order.items.map((item) => `${item.quantity} ${item.unit} ${item.name}`).join(" · ")}</div><span className="customer-order-store"><Store size={12} /> {order.store_name} <i>·</i> {statusLabel(order.fulfillment)}</span></div><strong className="customer-order-total">{money(order.total_amount)}</strong></article>;
}

function Metric({ icon, label, value, detail, tone }: { icon: React.ReactNode; label: string; value: string; detail: string; tone: string }) {
  return <motion.article className="metric-card" whileHover={{ y: -2 }}><div className={`metric-icon metric-${tone}`}>{icon}</div><span className="metric-label">{label}</span><strong className="metric-value">{value}</strong><span className="metric-detail">{detail}</span><span className="metric-line" /></motion.article>;
}

function StatusPill({ status }: { status: string }) {
  return <span className={`status-pill status-${status}`}><i />{statusLabel(status)}</span>;
}

function ActivityFeed({ items }: { items: Dashboard["activity"] }) {
  return <section className="activity-section section-block" id="activity"><div className="section-heading"><div><span className="section-kicker">NETWORK PULSE</span><h2>Recent activity</h2></div><span className="subtle-label">Shared across roles</span></div><div className="activity-feed">{items.map((item) => <div className="activity-row" key={item.id}><div className={`activity-icon activity-${item.entity_type}`}><Activity size={15} /></div><div className="activity-copy"><strong>{item.message}</strong><span>{item.display_name ?? "Bolovyapaari"} <i>·</i> {dateLabel(item.created_at)}</span></div></div>)}</div></section>;
}

function productIcon(id: string) {
  const icons: Record<string, string> = { milk: "🥛", bread: "🍞", rice: "🍚", atta: "🌾", sugar: "🧂", oil: "🫒", eggs: "🥚", biscuits: "🍪", tea: "🍵", coffee: "☕" };
  return <span aria-hidden="true" className="product-emoji">{icons[id] ?? "🛒"}</span>;
}
