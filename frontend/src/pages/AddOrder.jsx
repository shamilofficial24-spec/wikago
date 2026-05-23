import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, CHANNELS, AGGREGATORS, COURIERS } from "@/lib/format";
import { Card } from "@/components/Primitives";
import { ArrowLeft, Save, Loader2, Copy, Layers, Zap, Package } from "lucide-react";

const empty = {
  inventory_id: null,
  product_name: "",
  qty: 1,
  selling_price: 0,
  cost_per_unit: 0,
  payment_type: "COD",
  shipping: 0,
  cod_fee: 0,
  platform_fee: 0,
  ad_spend: 0,
  returns: 0,
  other_deductions: 0,
  gst_pct: 0,
  gst_mode: "exclusive",
  channel: "Meesho",
  aggregator: "",
  courier: "",
  customer_name: "",
  awb: "",
  notes: "",
};

export default function AddOrder() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [preview, setPreview] = useState({ revenue: 0, total_cost: 0, net_profit: 0 });
  const [inventory, setInventory] = useState([]);
  const [saving, setSaving] = useState(false);
  const [bulkCount, setBulkCount] = useState(1);

  useEffect(() => {
    if (!activeBusiness) return;
    api.get("/inventory", { params: { business_id: activeBusiness.id } }).then((r) => setInventory(r.data));
  }, [activeBusiness]);

  useEffect(() => {
    if (!activeBusiness) return;
    const t = setTimeout(() => {
      api.post("/orders/preview", form, { params: { business_id: activeBusiness.id } }).then((r) => setPreview(r.data)).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [form, activeBusiness]);

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  const pickProduct = (id) => {
    const it = inventory.find((i) => i.id === id);
    if (it) {
      update("inventory_id", id);
      update("product_name", it.name);
      update("selling_price", Number(it.selling_price));
      update("cost_per_unit", Number(it.cost_price));
    } else {
      update("inventory_id", null);
    }
  };

  const save = async () => {
    if (!form.product_name) return alert("Product name is required");
    setSaving(true);
    try {
      if (bulkCount > 1) {
        await api.post("/orders/bulk", { order: form, count: bulkCount }, { params: { business_id: activeBusiness.id } });
      } else {
        await api.post("/orders", form, { params: { business_id: activeBusiness.id } });
      }
      navigate("/entries");
    } catch (e) {
      alert(e.response?.data?.detail || "Could not save order");
    } finally {
      setSaving(false);
    }
  };

  const isProfit = preview.net_profit >= 0;

  return (
    <div className="space-y-4 animate-fade-up" data-testid="add-order-page">
      <div className="flex items-center gap-3">
        <button onClick={() => navigate(-1)} className="h-9 w-9 rounded-lg border border-border bg-card grid place-items-center">
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">New</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Add Order</h1>
        </div>
      </div>

      {/* Live P&L preview */}
      <Card className={`p-4 border-l-4 ${isProfit ? "border-l-profit" : "border-l-loss"}`} data-testid="live-pnl-preview">
        <div className="flex items-center justify-between">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Live Profit/Loss</div>
          <div className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isProfit ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss"}`}>
            {isProfit ? "Profit" : "Loss"}
          </div>
        </div>
        <div className={`mt-1 font-heading font-extrabold text-3xl tabular-nums ${isProfit ? "text-profit" : "text-loss"}`}>
          {fmtINR(preview.net_profit, { showSign: true })}
        </div>
        <div className="mt-1 text-xs text-muted-foreground tabular-nums">
          Revenue {fmtINR(preview.revenue)} · Costs {fmtINR(preview.total_cost)}
        </div>
      </Card>

      {/* Product picker */}
      <Card className="p-4 space-y-3" data-testid="product-section">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Product</div>
        {inventory.length > 0 && (
          <select
            value={form.inventory_id || ""}
            onChange={(e) => pickProduct(e.target.value)}
            data-testid="product-picker"
            className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium"
          >
            <option value="">— New / Manual entry —</option>
            {inventory.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} (stock: {i.stock})
              </option>
            ))}
          </select>
        )}
        <input
          required
          value={form.product_name}
          onChange={(e) => update("product_name", e.target.value)}
          placeholder="Product name"
          data-testid="product-name-input"
          className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium"
        />
        <div className="grid grid-cols-3 gap-2">
          <NumberInput label="Qty" value={form.qty} onChange={(v) => update("qty", v)} testid="qty-input" />
          <NumberInput label="Sell Price" value={form.selling_price} onChange={(v) => update("selling_price", v)} prefix="₹" testid="price-input" />
          <NumberInput label="Cost/Unit" value={form.cost_per_unit} onChange={(v) => update("cost_per_unit", v)} prefix="₹" testid="cost-input" />
        </div>
      </Card>

      {/* Channel */}
      <Card className="p-4 space-y-3" data-testid="channel-section">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Channel & Logistics</div>
        <div className="flex flex-wrap gap-1.5">
          {CHANNELS.map((c) => (
            <button
              key={c.id}
              onClick={() => update("channel", c.id)}
              data-testid={`channel-pick-${c.id}`}
              className={`px-3 h-9 rounded-full text-xs font-bold border ${form.channel === c.id ? "text-white border-transparent" : "bg-card border-border text-muted-foreground"}`}
              style={form.channel === c.id ? { backgroundColor: c.color } : {}}
            >
              {c.id}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select value={form.aggregator} onChange={(e) => update("aggregator", e.target.value)} data-testid="aggregator-input" className="h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium">
            <option value="">Aggregator…</option>
            {AGGREGATORS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
          <select value={form.courier} onChange={(e) => update("courier", e.target.value)} data-testid="courier-input" className="h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium">
            <option value="">Courier…</option>
            {COURIERS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>
      </Card>

      {/* Payment & costs */}
      <Card className="p-4 space-y-3" data-testid="payment-section">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Payment & Costs</div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => update("payment_type", "COD")} className={`h-11 rounded-lg font-bold text-sm border ${form.payment_type === "COD" ? "bg-warn-soft border-warning text-warn" : "bg-card border-border text-muted-foreground"}`} data-testid="payment-cod">COD</button>
          <button onClick={() => update("payment_type", "Prepaid")} className={`h-11 rounded-lg font-bold text-sm border ${form.payment_type === "Prepaid" ? "bg-profit-soft border-profit text-profit" : "bg-card border-border text-muted-foreground"}`} data-testid="payment-prepaid">Prepaid</button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="Shipping" value={form.shipping} onChange={(v) => update("shipping", v)} prefix="₹" />
          {form.payment_type === "COD" && <NumberInput label="COD Fee" value={form.cod_fee} onChange={(v) => update("cod_fee", v)} prefix="₹" />}
          <NumberInput label="Platform Fee" value={form.platform_fee} onChange={(v) => update("platform_fee", v)} prefix="₹" />
          <NumberInput label="Ad Spend" value={form.ad_spend} onChange={(v) => update("ad_spend", v)} prefix="₹" />
          <NumberInput label="Returns" value={form.returns} onChange={(v) => update("returns", v)} prefix="₹" />
          <NumberInput label="Other" value={form.other_deductions} onChange={(v) => update("other_deductions", v)} prefix="₹" />
        </div>
      </Card>

      {/* GST */}
      <Card className="p-4 space-y-3" data-testid="gst-section">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">GST (optional)</div>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="GST %" value={form.gst_pct} onChange={(v) => update("gst_pct", v)} suffix="%" />
          <select value={form.gst_mode} onChange={(e) => update("gst_mode", e.target.value)} className="h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium">
            <option value="exclusive">Exclusive of GST</option>
            <option value="inclusive">Inclusive of GST</option>
          </select>
        </div>
      </Card>

      {/* Notes */}
      <Card className="p-4 space-y-3" data-testid="meta-section">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Customer & notes</div>
        <div className="grid grid-cols-2 gap-2">
          <input value={form.customer_name} onChange={(e) => update("customer_name", e.target.value)} placeholder="Customer name" className="h-12 px-3 rounded-lg border border-input bg-card text-sm" />
          <input value={form.awb} onChange={(e) => update("awb", e.target.value)} placeholder="AWB / Tracking #" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
        </div>
        <textarea value={form.notes} onChange={(e) => update("notes", e.target.value)} placeholder="Notes" rows={2} className="w-full px-3 py-2 rounded-lg border border-input bg-card text-sm" />
      </Card>

      {/* Bulk count */}
      <Card className="p-4 flex items-center justify-between" data-testid="bulk-section">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Bulk add</div>
          <div className="text-sm text-muted-foreground">Save same order multiple times</div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setBulkCount(Math.max(1, bulkCount - 1))} className="h-9 w-9 rounded-lg bg-muted font-bold">−</button>
          <div className="w-10 text-center font-heading font-bold tabular-nums" data-testid="bulk-count">{bulkCount}</div>
          <button onClick={() => setBulkCount(Math.min(100, bulkCount + 1))} className="h-9 w-9 rounded-lg bg-muted font-bold">+</button>
        </div>
      </Card>

      <button
        onClick={save}
        disabled={saving}
        data-testid="save-order-btn"
        className="w-full h-12 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition disabled:opacity-60"
      >
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Save {bulkCount > 1 ? `${bulkCount} orders` : "order"}
      </button>
    </div>
  );
}

function NumberInput({ label, value, onChange, prefix, suffix, testid }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">{label}</span>
      <div className="mt-1 flex items-center h-12 rounded-lg border border-input bg-card overflow-hidden">
        {prefix && <span className="px-2 text-sm text-muted-foreground">{prefix}</span>}
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value) || 0)}
          data-testid={testid}
          className="w-full h-full px-2 bg-transparent text-sm font-bold tabular-nums focus:outline-none"
          step="any"
          inputMode="decimal"
        />
        {suffix && <span className="px-2 text-sm text-muted-foreground">{suffix}</span>}
      </div>
    </label>
  );
}
