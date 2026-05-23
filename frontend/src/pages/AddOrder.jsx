import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, CHANNELS, AGGREGATORS, COURIERS } from "@/lib/format";
import { Card } from "@/components/Primitives";
import { ArrowLeft, Save, Loader2, Copy, Layers, Zap, Package, BookMarked, FileText, X } from "lucide-react";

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
  const [templates, setTemplates] = useState([]);
  const [drafts, setDrafts] = useState([]);
  const [showTpl, setShowTpl] = useState(false);
  const [showDraft, setShowDraft] = useState(false);

  useEffect(() => {
    if (!activeBusiness) return;
    api.get("/inventory", { params: { business_id: activeBusiness.id } }).then((r) => setInventory(r.data));
    api.get("/templates", { params: { business_id: activeBusiness.id } }).then((r) => setTemplates(r.data));
    api.get("/drafts", { params: { business_id: activeBusiness.id } }).then((r) => setDrafts(r.data));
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

  const saveAsTemplate = async () => {
    const name = window.prompt("Name this template (e.g. 'Meesho Kurta COD')");
    if (!name) return;
    await api.post("/templates", { name, config: form }, { params: { business_id: activeBusiness.id } });
    const r = await api.get("/templates", { params: { business_id: activeBusiness.id } });
    setTemplates(r.data);
    alert("Template saved");
  };

  const saveAsDraft = async () => {
    await api.post("/drafts", { config: form }, { params: { business_id: activeBusiness.id } });
    const r = await api.get("/drafts", { params: { business_id: activeBusiness.id } });
    setDrafts(r.data);
    alert("Draft saved");
  };

  const loadConfig = (config) => {
    setForm({ ...empty, ...config });
    setShowTpl(false);
    setShowDraft(false);
  };

  const deleteTemplate = async (id) => {
    await api.delete(`/templates/${id}`, { params: { business_id: activeBusiness.id } });
    setTemplates((t) => t.filter((x) => x.id !== id));
  };

  const deleteDraft = async (id) => {
    await api.delete(`/drafts/${id}`, { params: { business_id: activeBusiness.id } });
    setDrafts((d) => d.filter((x) => x.id !== id));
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

      {/* Templates & Drafts quick toolbar */}
      <div className="flex gap-2">
        <button onClick={() => setShowTpl(true)} data-testid="open-templates" className="flex-1 h-10 rounded-lg border border-border bg-card text-xs font-bold inline-flex items-center justify-center gap-1.5">
          <BookMarked className="h-3.5 w-3.5" /> Templates {templates.length > 0 && <span className="px-1.5 rounded-full bg-primary text-primary-foreground text-[10px]">{templates.length}</span>}
        </button>
        <button onClick={() => setShowDraft(true)} data-testid="open-drafts" className="flex-1 h-10 rounded-lg border border-border bg-card text-xs font-bold inline-flex items-center justify-center gap-1.5">
          <FileText className="h-3.5 w-3.5" /> Drafts {drafts.length > 0 && <span className="px-1.5 rounded-full bg-primary text-primary-foreground text-[10px]">{drafts.length}</span>}
        </button>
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

      <div className="grid grid-cols-2 gap-2">
        <button onClick={saveAsTemplate} data-testid="save-as-template" className="h-11 rounded-lg border border-border bg-card text-xs font-bold inline-flex items-center justify-center gap-1.5">
          <BookMarked className="h-3.5 w-3.5" /> Save Template
        </button>
        <button onClick={saveAsDraft} data-testid="save-as-draft" className="h-11 rounded-lg border border-border bg-card text-xs font-bold inline-flex items-center justify-center gap-1.5">
          <FileText className="h-3.5 w-3.5" /> Save Draft
        </button>
      </div>

      {showTpl && (
        <PickerModal title="Pick Template" items={templates} onClose={() => setShowTpl(false)} onPick={loadConfig} onDelete={deleteTemplate} emptyText="No saved templates yet. Build an order and tap Save Template." />
      )}
      {showDraft && (
        <PickerModal title="Pick Draft" items={drafts.map((d) => ({ id: d.id, name: d.config?.product_name || "Untitled draft", config: d.config }))} onClose={() => setShowDraft(false)} onPick={loadConfig} onDelete={deleteDraft} emptyText="No drafts. Save an in-progress order with Save Draft." />
      )}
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

function PickerModal({ title, items, onClose, onPick, onDelete, emptyText }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="picker-modal">
      <div className="bg-card w-full md:max-w-md max-h-[80vh] overflow-y-auto rounded-t-2xl md:rounded-2xl p-5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="font-heading font-bold text-xl">{title}</div>
          <button onClick={onClose} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>
        {items.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-6">{emptyText}</div>
        ) : (
          items.map((t) => (
            <div key={t.id} className="flex items-center gap-2 p-3 border border-border rounded-lg hover:bg-muted">
              <button onClick={() => onPick(t.config)} data-testid={`picker-item-${t.id}`} className="flex-1 text-left">
                <div className="font-bold text-sm">{t.name}</div>
                <div className="text-[11px] text-muted-foreground">
                  {t.config?.channel || ""} · {t.config?.qty || 0} × ₹{t.config?.selling_price || 0}
                </div>
              </button>
              <button onClick={() => onDelete(t.id)} className="text-loss h-8 w-8 grid place-items-center">×</button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
