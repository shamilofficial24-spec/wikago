import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR } from "@/lib/format";
import { Card, EmptyState } from "@/components/Primitives";
import {
  ShoppingCart, Search, Plus, Minus, Trash2, X, Save, Loader2, Package,
  CreditCard, Wallet, IndianRupee, Smartphone, Receipt, Printer, Check, User, Percent,
} from "lucide-react";

const PAYMENT_METHODS = [
  { id: "Cash", icon: IndianRupee, color: "bg-emerald-100 text-emerald-700" },
  { id: "UPI", icon: Smartphone, color: "bg-blue-100 text-blue-700" },
  { id: "Card", icon: CreditCard, color: "bg-violet-100 text-violet-700" },
  { id: "Credit", icon: Wallet, color: "bg-amber-100 text-amber-700" },
];

export default function POS() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const [inventory, setInventory] = useState([]);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]); // [{inventory_id, name, qty, selling_price, cost_price}]
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [discount, setDiscount] = useState(0);
  const [discountType, setDiscountType] = useState("flat"); // flat | percent
  const [gstPct, setGstPct] = useState(0);
  const [saving, setSaving] = useState(false);
  const [receipt, setReceipt] = useState(null);

  useEffect(() => {
    if (!activeBusiness) return;
    api.get("/inventory", { params: { business_id: activeBusiness.id } }).then((r) => setInventory(r.data));
    setGstPct(activeBusiness.default_gst_pct || 0);
  }, [activeBusiness]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inventory;
    return inventory.filter((i) => i.name.toLowerCase().includes(q) || (i.sku || "").toLowerCase().includes(q));
  }, [inventory, search]);

  const subtotal = useMemo(() => cart.reduce((s, c) => s + c.qty * c.selling_price, 0), [cart]);
  const discountAmount = discountType === "percent" ? subtotal * (Number(discount) / 100) : Number(discount);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const gstAmount = afterDiscount * (Number(gstPct) / 100);
  const total = afterDiscount + gstAmount;
  const productCost = useMemo(() => cart.reduce((s, c) => s + c.qty * c.cost_price, 0), [cart]);

  const addToCart = (item) => {
    setCart((c) => {
      const existing = c.find((x) => x.inventory_id === item.id);
      if (existing) {
        return c.map((x) => x.inventory_id === item.id ? { ...x, qty: x.qty + 1 } : x);
      }
      return [...c, {
        inventory_id: item.id,
        name: item.name,
        qty: 1,
        selling_price: Number(item.selling_price),
        cost_price: Number(item.cost_price),
        stock: Number(item.stock),
      }];
    });
  };

  const updateQty = (idx, delta) => {
    setCart((c) => c.map((x, i) => i === idx ? { ...x, qty: Math.max(1, x.qty + delta) } : x));
  };

  const setQty = (idx, qty) => {
    const n = Math.max(1, parseInt(qty) || 1);
    setCart((c) => c.map((x, i) => i === idx ? { ...x, qty: n } : x));
  };

  const removeFromCart = (idx) => setCart((c) => c.filter((_, i) => i !== idx));

  const clearAll = () => {
    if (cart.length === 0) return;
    if (!window.confirm("Clear cart?")) return;
    setCart([]); setCustomerName(""); setCustomerPhone(""); setDiscount(0);
  };

  const checkout = async () => {
    if (cart.length === 0) return alert("Cart is empty");
    setSaving(true);
    try {
      // Distribute discount proportionally across line items by value
      const valueTotal = subtotal || 1;
      const created = [];
      for (const item of cart) {
        const lineValue = item.qty * item.selling_price;
        const lineDiscount = (lineValue / valueTotal) * discountAmount;
        const lineGst = ((lineValue - lineDiscount) * gstPct) / 100;
        const customerLabel = customerName ? `${customerName}${customerPhone ? ` (${customerPhone})` : ""}` : "Walk-in";
        const payload = {
          inventory_id: item.inventory_id,
          product_name: item.name,
          qty: item.qty,
          selling_price: item.selling_price,
          cost_per_unit: item.cost_price,
          payment_type: paymentMode === "Credit" ? "COD" : "Prepaid",
          shipping: 0,
          cod_fee: 0,
          platform_fee: 0,
          ad_spend: 0,
          returns: 0,
          other_deductions: lineDiscount,
          gst_pct: gstPct,
          gst_mode: "exclusive",
          channel: "Walk-in",
          aggregator: "",
          courier: "",
          customer_name: customerLabel,
          notes: `POS · ${paymentMode}${lineDiscount > 0 ? ` · disc ₹${lineDiscount.toFixed(2)}` : ""}`,
        };
        const r = await api.post("/orders", payload, { params: { business_id: activeBusiness.id } });
        created.push(r.data);
      }
      // Build receipt
      setReceipt({
        no: `POS-${Date.now().toString().slice(-6)}`,
        ts: new Date(),
        items: [...cart],
        subtotal, discount: discountAmount, gst: gstAmount, total,
        paymentMode, customerName, customerPhone,
        businessName: activeBusiness.name,
      });
      setCart([]); setCustomerName(""); setCustomerPhone(""); setDiscount(0);
      // refresh inventory stock
      api.get("/inventory", { params: { business_id: activeBusiness.id } }).then((r) => setInventory(r.data));
    } catch (e) {
      alert(e.response?.data?.detail || "Checkout failed");
    } finally {
      setSaving(false);
    }
  };

  if (receipt) {
    return <ReceiptView receipt={receipt} onNew={() => setReceipt(null)} onHome={() => navigate("/")} />;
  }

  return (
    <div className="space-y-4 animate-fade-up pb-32" data-testid="pos-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Walk-in</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">POS Sale</h1>
        </div>
        {cart.length > 0 && (
          <button onClick={clearAll} data-testid="pos-clear" className="text-xs font-bold text-loss inline-flex items-center gap-1"><Trash2 className="h-3 w-3" /> Clear</button>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search products by name or SKU…"
          data-testid="pos-search"
          className="w-full h-12 pl-10 pr-3 rounded-xl border border-border bg-card text-sm font-medium"
        />
      </div>

      {/* Cart summary card */}
      {cart.length > 0 && (
        <Card className="p-3" data-testid="pos-cart-card">
          <div className="flex items-center justify-between mb-2">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
              Cart · {cart.length} item{cart.length > 1 ? "s" : ""}
            </div>
            <div className="font-heading font-extrabold text-xl tabular-nums">{fmtINR(total)}</div>
          </div>
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {cart.map((c, idx) => (
              <div key={idx} className="flex items-center gap-2 py-1.5 border-b border-border last:border-0" data-testid={`pos-cart-row-${idx}`}>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm truncate">{c.name}</div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">{fmtINR(c.selling_price)} × {c.qty} = {fmtINR(c.selling_price * c.qty)}</div>
                </div>
                <div className="flex items-center gap-1">
                  <button onClick={() => updateQty(idx, -1)} className="h-7 w-7 rounded-md bg-muted font-bold"><Minus className="h-3 w-3 mx-auto" /></button>
                  <input type="number" value={c.qty} onChange={(e) => setQty(idx, e.target.value)} className="w-10 h-7 text-center text-sm font-bold rounded-md border border-input bg-card tabular-nums" />
                  <button onClick={() => updateQty(idx, +1)} className="h-7 w-7 rounded-md bg-muted font-bold"><Plus className="h-3 w-3 mx-auto" /></button>
                  <button onClick={() => removeFromCart(idx)} className="h-7 w-7 rounded-md text-loss"><X className="h-3.5 w-3.5 mx-auto" /></button>
                </div>
              </div>
            ))}
          </div>

          {/* Discount + GST */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="flex items-center h-10 rounded-lg border border-input overflow-hidden">
              <button onClick={() => setDiscountType("flat")} className={`px-2 h-full text-xs font-bold ${discountType === "flat" ? "bg-primary text-primary-foreground" : "bg-card"}`}>₹</button>
              <button onClick={() => setDiscountType("percent")} className={`px-2 h-full text-xs font-bold ${discountType === "percent" ? "bg-primary text-primary-foreground" : "bg-card"}`}>%</button>
              <input type="number" value={discount} onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)} placeholder="Discount" data-testid="pos-discount" className="w-full h-full px-2 text-sm font-bold tabular-nums bg-card" />
            </div>
            <div className="flex items-center h-10 rounded-lg border border-input overflow-hidden bg-card">
              <span className="px-2 text-xs text-muted-foreground">GST</span>
              <input type="number" value={gstPct} onChange={(e) => setGstPct(parseFloat(e.target.value) || 0)} placeholder="0" data-testid="pos-gst" className="w-full h-full px-2 text-sm font-bold tabular-nums" />
              <span className="px-2 text-xs text-muted-foreground">%</span>
            </div>
          </div>

          {/* Totals */}
          <div className="mt-3 space-y-1 text-xs">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span className="tabular-nums font-bold">{fmtINR(subtotal)}</span></div>
            {discountAmount > 0 && <div className="flex justify-between text-loss"><span>Discount</span><span className="tabular-nums">- {fmtINR(discountAmount)}</span></div>}
            {gstAmount > 0 && <div className="flex justify-between"><span className="text-muted-foreground">GST</span><span className="tabular-nums">{fmtINR(gstAmount)}</span></div>}
            <div className="flex justify-between text-sm pt-1 border-t border-border"><span className="font-bold">Total</span><span className="font-heading font-extrabold tabular-nums">{fmtINR(total)}</span></div>
            <div className="flex justify-between text-[11px]"><span className="text-muted-foreground">Estimated profit</span><span className={`tabular-nums font-bold ${(total - productCost) >= 0 ? "text-profit" : "text-loss"}`}>{fmtINR(total - productCost, { showSign: true })}</span></div>
          </div>
        </Card>
      )}

      {/* Products grid */}
      <div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">
          {filtered.length} product{filtered.length !== 1 ? "s" : ""}
        </div>
        {filtered.length === 0 ? (
          <EmptyState icon={Package} title="No products" description="Add products in Inventory before running POS sales." />
        ) : (
          <div className="grid grid-cols-2 gap-2" data-testid="pos-product-grid">
            {filtered.map((item) => {
              const oos = Number(item.stock) <= 0;
              return (
                <button
                  key={item.id}
                  onClick={() => !oos && addToCart(item)}
                  disabled={oos}
                  data-testid={`pos-product-${item.id}`}
                  className={`p-3 rounded-xl border text-left active:scale-95 transition ${oos ? "border-border bg-muted opacity-50" : "border-border bg-card hover:border-primary"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center font-heading font-bold text-xs">{item.name.slice(0, 2).toUpperCase()}</div>
                    <div className={`text-[10px] font-bold tabular-nums ${oos ? "text-loss" : Number(item.stock) <= Number(item.low_alert) ? "text-warn" : "text-muted-foreground"}`}>
                      {oos ? "OOS" : `Stock: ${item.stock}`}
                    </div>
                  </div>
                  <div className="mt-2 font-bold text-sm leading-tight line-clamp-2">{item.name}</div>
                  <div className="mt-1 font-heading font-bold text-base tabular-nums">{fmtINR(item.selling_price)}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky checkout bar */}
      {cart.length > 0 && (
        <div className="fixed bottom-16 md:bottom-0 inset-x-0 z-30 bg-card border-t border-border p-3" data-testid="pos-checkout-bar">
          <div className="max-w-screen-md mx-auto space-y-2">
            {/* Customer */}
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <User className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Customer name" data-testid="pos-customer-name" className="w-full h-10 pl-8 pr-2 rounded-lg border border-input bg-card text-xs" />
              </div>
              <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone (optional)" data-testid="pos-customer-phone" className="h-10 px-3 rounded-lg border border-input bg-card text-xs tabular-nums" />
            </div>

            {/* Payment mode */}
            <div className="grid grid-cols-4 gap-1.5">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setPaymentMode(m.id)}
                  data-testid={`pos-pay-${m.id}`}
                  className={`h-10 rounded-lg text-xs font-bold border inline-flex items-center justify-center gap-1 ${paymentMode === m.id ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card text-muted-foreground"}`}
                >
                  <m.icon className="h-3 w-3" /> {m.id}
                </button>
              ))}
            </div>

            <button
              onClick={checkout}
              disabled={saving}
              data-testid="pos-checkout-btn"
              className="w-full h-12 rounded-lg bg-profit text-white font-heading font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.98]"
            >
              {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
              Charge {fmtINR(total)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ReceiptView({ receipt, onNew, onHome }) {
  const print = () => window.print();
  const share = () => {
    const lines = [
      `🧾 *${receipt.businessName}*`,
      `Receipt #${receipt.no}`,
      `${receipt.ts.toLocaleString("en-IN")}`,
      receipt.customerName ? `Customer: ${receipt.customerName}` : null,
      ``,
      ...receipt.items.map((i) => `${i.name} × ${i.qty} = ₹${(i.selling_price * i.qty).toFixed(2)}`),
      ``,
      `Subtotal: ₹${receipt.subtotal.toFixed(2)}`,
      receipt.discount > 0 ? `Discount: -₹${receipt.discount.toFixed(2)}` : null,
      receipt.gst > 0 ? `GST: ₹${receipt.gst.toFixed(2)}` : null,
      `*Total: ₹${receipt.total.toFixed(2)}*`,
      `Paid via: ${receipt.paymentMode}`,
      ``,
      `_Sent via WIKAGO POS_`,
    ].filter(Boolean).join("\n");
    const msg = encodeURIComponent(lines);
    const target = receipt.customerPhone ? `https://wa.me/${receipt.customerPhone.replace(/\D/g, "")}?text=${msg}` : `https://wa.me/?text=${msg}`;
    window.open(target, "_blank");
  };

  return (
    <div className="max-w-md mx-auto space-y-4 animate-fade-up" data-testid="pos-receipt">
      <div className="text-center py-4">
        <div className="mx-auto h-16 w-16 rounded-full bg-profit-soft text-profit grid place-items-center mb-3">
          <Check className="h-8 w-8" />
        </div>
        <div className="font-heading font-extrabold text-2xl">Sale Complete</div>
        <div className="text-sm text-muted-foreground">Receipt #{receipt.no}</div>
      </div>

      <Card className="p-5 print:shadow-none">
        <div className="text-center pb-3 border-b border-dashed border-border">
          <div className="font-heading font-bold text-lg">{receipt.businessName}</div>
          <div className="text-[11px] text-muted-foreground">{receipt.ts.toLocaleString("en-IN")}</div>
        </div>

        {receipt.customerName && (
          <div className="text-xs py-2 border-b border-dashed border-border">
            <div className="text-muted-foreground">Customer:</div>
            <div className="font-bold">{receipt.customerName}{receipt.customerPhone ? ` · ${receipt.customerPhone}` : ""}</div>
          </div>
        )}

        <div className="py-2 space-y-1">
          {receipt.items.map((i, idx) => (
            <div key={idx} className="flex justify-between text-xs">
              <div className="flex-1">
                <div className="font-bold">{i.name}</div>
                <div className="text-muted-foreground tabular-nums">{i.qty} × {fmtINR(i.selling_price)}</div>
              </div>
              <div className="font-bold tabular-nums">{fmtINR(i.qty * i.selling_price)}</div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-dashed border-border space-y-1 text-xs">
          <div className="flex justify-between"><span>Subtotal</span><span className="tabular-nums">{fmtINR(receipt.subtotal)}</span></div>
          {receipt.discount > 0 && <div className="flex justify-between text-loss"><span>Discount</span><span className="tabular-nums">- {fmtINR(receipt.discount)}</span></div>}
          {receipt.gst > 0 && <div className="flex justify-between"><span>GST</span><span className="tabular-nums">{fmtINR(receipt.gst)}</span></div>}
          <div className="flex justify-between font-heading font-extrabold text-base pt-1 border-t border-border">
            <span>TOTAL</span>
            <span className="tabular-nums">{fmtINR(receipt.total)}</span>
          </div>
          <div className="flex justify-between text-muted-foreground">
            <span>Paid via</span>
            <span className="font-bold">{receipt.paymentMode}</span>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-dashed border-border text-center text-[10px] text-muted-foreground">
          Thank you for your purchase!<br />
          Powered by WIKAGO
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2 print:hidden">
        <button onClick={share} data-testid="receipt-whatsapp" className="h-11 rounded-lg bg-[#25D366] text-white font-bold text-sm inline-flex items-center justify-center gap-2">
          <Receipt className="h-4 w-4" /> WhatsApp
        </button>
        <button onClick={print} data-testid="receipt-print" className="h-11 rounded-lg border border-border bg-card font-bold text-sm inline-flex items-center justify-center gap-2">
          <Printer className="h-4 w-4" /> Print
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2 print:hidden">
        <button onClick={onNew} data-testid="receipt-new" className="h-11 rounded-lg bg-primary text-primary-foreground font-bold text-sm">New Sale</button>
        <button onClick={onHome} data-testid="receipt-home" className="h-11 rounded-lg border border-border bg-card font-bold text-sm">Dashboard</button>
      </div>
    </div>
  );
}
