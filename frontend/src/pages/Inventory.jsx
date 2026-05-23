import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtDate } from "@/lib/format";
import { Card, EmptyState, StatusPill } from "@/components/Primitives";
import { Plus, Package, AlertTriangle, Phone, BarChart3, Trash2, X, Save, Loader2, History } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";

const TABS = [
  { id: "products", label: "Products", icon: Package },
  { id: "restock", label: "Restock", icon: AlertTriangle },
  { id: "value", label: "Stock Value", icon: BarChart3 },
  { id: "suppliers", label: "Suppliers", icon: Phone },
];

export default function Inventory() {
  const { activeBusiness } = useAuth();
  const [items, setItems] = useState([]);
  const [tab, setTab] = useState("products");
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState(null);

  const load = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    try {
      const r = await api.get("/inventory", { params: { business_id: activeBusiness.id } });
      setItems(r.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [activeBusiness]);

  const restock = useMemo(
    () => items.filter((i) => Number(i.stock) <= Number(i.low_alert)).sort((a, b) => Number(a.stock) - Number(b.stock)),
    [items]
  );

  const stockValueData = useMemo(() => {
    return items.map((i) => ({
      name: i.name.length > 12 ? i.name.slice(0, 12) + "…" : i.name,
      value: Number(i.stock) * Number(i.cost_price),
    })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [items]);

  const totalValue = useMemo(() => items.reduce((s, i) => s + Number(i.stock) * Number(i.cost_price), 0), [items]);

  return (
    <div className="space-y-4 animate-fade-up" data-testid="inventory-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{items.length} items</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Inventory</h1>
        </div>
        <button onClick={() => setEdit({})} data-testid="add-item-btn" className="h-9 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm inline-flex items-center gap-1.5 active:scale-95">
          <Plus className="h-4 w-4" /> Add Item
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-muted rounded-lg p-0.5 overflow-x-auto no-scrollbar">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            data-testid={`inventory-tab-${t.id}`}
            className={`flex-1 min-w-fit px-3 py-2 rounded-md text-xs font-bold transition flex items-center justify-center gap-1.5 whitespace-nowrap ${
              tab === t.id ? "bg-card shadow-sm" : "text-muted-foreground"
            }`}
          >
            <t.icon className="h-3.5 w-3.5" /> {t.label}
            {t.id === "restock" && restock.length > 0 && (
              <span className="ml-1 px-1.5 rounded-full bg-warning text-white text-[10px]">{restock.length}</span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">{[1, 2, 3].map(i => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse-soft" />)}</div>
      ) : tab === "products" ? (
        items.length === 0 ? (
          <EmptyState icon={Package} title="No products yet" description="Add products to track stock and auto-fill orders." action={
            <button onClick={() => setEdit({})} className="px-4 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm">Add Item</button>
          } />
        ) : (
          <div className="space-y-2" data-testid="products-list">
            {items.map((i) => (
              <Card key={i.id} className="p-3 flex items-center gap-3" data-testid={`inv-row-${i.id}`}>
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center font-heading font-bold">{i.name.slice(0, 2).toUpperCase()}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm truncate">{i.name}</div>
                  <div className="text-[11px] text-muted-foreground tabular-nums">
                    {fmtINR(i.selling_price)} · cost {fmtINR(i.cost_price)}
                  </div>
                </div>
                <div className="text-right">
                  <div className={`font-heading font-bold tabular-nums ${Number(i.stock) <= 0 ? "text-loss" : Number(i.stock) <= Number(i.low_alert) ? "text-warn" : "text-foreground"}`}>{i.stock}</div>
                  <button onClick={() => setEdit(i)} className="text-[10px] text-primary font-bold">edit</button>
                </div>
              </Card>
            ))}
          </div>
        )
      ) : tab === "restock" ? (
        restock.length === 0 ? (
          <EmptyState icon={AlertTriangle} title="All stocked up" description="No items below their low-stock threshold right now." />
        ) : (
          <div className="space-y-2" data-testid="restock-list">
            {restock.map((i) => (
              <Card key={i.id} className="p-3" data-testid={`restock-row-${i.id}`}>
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm">{i.name}</div>
                  <StatusPill status={Number(i.stock) <= 0 ? "Out of stock" : "Low"} type={Number(i.stock) <= 0 ? "loss" : "warning"} />
                </div>
                <div className="mt-1 text-xs text-muted-foreground tabular-nums">Stock: {i.stock} / Alert at: {i.low_alert}</div>
                {i.supplier_name && (
                  <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-muted">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Supplier</div>
                      <div className="text-xs font-bold">{i.supplier_name}</div>
                    </div>
                    {i.supplier_phone && (
                      <a href={`tel:${i.supplier_phone}`} className="h-8 w-8 rounded-lg bg-profit text-white grid place-items-center" data-testid={`call-supplier-${i.id}`}>
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                )}
              </Card>
            ))}
          </div>
        )
      ) : tab === "value" ? (
        <div className="space-y-3">
          <Card className="p-4" data-testid="stock-value-summary">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Total Inventory Value</div>
            <div className="mt-1 font-heading font-extrabold text-3xl tabular-nums">{fmtINR(totalValue)}</div>
          </Card>
          <Card className="p-4">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">Top products by value</div>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stockValueData} margin={{ top: 8, right: 8, bottom: 8, left: -16 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} interval={0} angle={-25} textAnchor="end" />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip formatter={(v) => fmtINR(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="value" fill="#1E3A8A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-2" data-testid="suppliers-list">
          {items.filter((i) => i.supplier_name).length === 0 ? (
            <EmptyState icon={Phone} title="No supplier notes" description="Add suppliers when creating products to keep contacts handy." />
          ) : (
            items.filter((i) => i.supplier_name).map((i) => (
              <Card key={i.id} className="p-3" data-testid={`supplier-row-${i.id}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-bold text-sm">{i.supplier_name}</div>
                    <div className="text-[11px] text-muted-foreground">{i.name}</div>
                  </div>
                  {i.supplier_phone && (
                    <a href={`tel:${i.supplier_phone}`} className="h-8 w-8 rounded-lg bg-profit text-white grid place-items-center">
                      <Phone className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <div><div className="text-muted-foreground text-[10px] font-bold uppercase">Lead</div><div className="tabular-nums font-bold">{i.supplier_lead_days || 0}d</div></div>
                  <div><div className="text-muted-foreground text-[10px] font-bold uppercase">MOQ</div><div className="tabular-nums font-bold">{i.supplier_moq || 0}</div></div>
                  <div><div className="text-muted-foreground text-[10px] font-bold uppercase">Stock</div><div className="tabular-nums font-bold">{i.stock}</div></div>
                </div>
                {i.supplier_notes && <div className="mt-2 text-xs text-muted-foreground">{i.supplier_notes}</div>}
              </Card>
            ))
          )}
        </div>
      )}

      {edit !== null && <ItemModal initial={edit} onClose={(saved) => { setEdit(null); if (saved) load(); }} businessId={activeBusiness?.id} />}
    </div>
  );
}

function ItemModal({ initial, onClose, businessId }) {
  const isNew = !initial?.id;
  const [form, setForm] = useState({
    name: initial?.name || "",
    sku: initial?.sku || "",
    selling_price: initial?.selling_price || 0,
    cost_price: initial?.cost_price || 0,
    stock: initial?.stock || 0,
    low_alert: initial?.low_alert || 5,
    supplier_name: initial?.supplier_name || "",
    supplier_phone: initial?.supplier_phone || "",
    supplier_lead_days: initial?.supplier_lead_days || 0,
    supplier_moq: initial?.supplier_moq || 0,
    supplier_notes: initial?.supplier_notes || "",
  });
  const [saving, setSaving] = useState(false);

  const u = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.name) return alert("Name is required");
    setSaving(true);
    try {
      if (isNew) {
        await api.post("/inventory", form, { params: { business_id: businessId } });
      } else {
        await api.patch(`/inventory/${initial.id}`, form, { params: { business_id: businessId } });
      }
      onClose(true);
    } catch (e) {
      alert(e.response?.data?.detail || "Failed");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Delete this item?")) return;
    await api.delete(`/inventory/${initial.id}`, { params: { business_id: businessId } });
    onClose(true);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="item-modal">
      <div className="bg-card w-full md:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-2xl p-5 space-y-3 animate-fade-up">
        <div className="flex items-center justify-between">
          <div className="font-heading font-bold text-xl">{isNew ? "Add Item" : "Edit Item"}</div>
          <button onClick={() => onClose(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>
        <input value={form.name} onChange={(e) => u("name", e.target.value)} placeholder="Product name *" data-testid="item-name-input" className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm" />
        <div className="grid grid-cols-2 gap-2">
          <input value={form.sku} onChange={(e) => u("sku", e.target.value)} placeholder="SKU" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.stock} onChange={(e) => u("stock", parseFloat(e.target.value) || 0)} placeholder="Stock" data-testid="item-stock-input" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.selling_price} onChange={(e) => u("selling_price", parseFloat(e.target.value) || 0)} placeholder="Sell ₹" data-testid="item-sell-input" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.cost_price} onChange={(e) => u("cost_price", parseFloat(e.target.value) || 0)} placeholder="Cost ₹" data-testid="item-cost-input" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.low_alert} onChange={(e) => u("low_alert", parseFloat(e.target.value) || 0)} placeholder="Low alert" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
        </div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold pt-2">Supplier (optional)</div>
        <div className="grid grid-cols-2 gap-2">
          <input value={form.supplier_name} onChange={(e) => u("supplier_name", e.target.value)} placeholder="Supplier name" className="h-12 px-3 rounded-lg border border-input bg-card text-sm" />
          <input value={form.supplier_phone} onChange={(e) => u("supplier_phone", e.target.value)} placeholder="Phone / WhatsApp" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.supplier_lead_days} onChange={(e) => u("supplier_lead_days", parseInt(e.target.value) || 0)} placeholder="Lead days" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.supplier_moq} onChange={(e) => u("supplier_moq", parseInt(e.target.value) || 0)} placeholder="MOQ" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
        </div>
        <textarea value={form.supplier_notes} onChange={(e) => u("supplier_notes", e.target.value)} placeholder="Notes" rows={2} className="w-full px-3 py-2 rounded-lg border border-input bg-card text-sm" />

        <div className="flex gap-2 pt-2">
          {!isNew && (
            <button onClick={remove} className="h-12 px-4 rounded-lg bg-loss-soft text-loss font-bold text-sm inline-flex items-center gap-1.5">
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
          <button onClick={save} disabled={saving} data-testid="save-item-btn" className="flex-1 h-12 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
