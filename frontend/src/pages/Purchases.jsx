import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtDate } from "@/lib/format";
import { Card, EmptyState, StatusPill } from "@/components/Primitives";
import { Plus, Truck, X, Save, Loader2, Trash2 } from "lucide-react";

export default function Purchases() {
  const { activeBusiness } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  const load = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    const r = await api.get("/purchases", { params: { business_id: activeBusiness.id } });
    setList(r.data);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-line */ }, [activeBusiness]);

  const totalSpent = list.reduce((s, p) => s + Number(p.total), 0);
  const totalDue = list.reduce((s, p) => s + Number(p.credit_due), 0);

  const remove = async (p) => {
    if (!window.confirm("Delete this purchase?")) return;
    await api.delete(`/purchases/${p.id}`, { params: { business_id: activeBusiness.id } });
    load();
  };

  return (
    <div className="space-y-4 animate-fade-up" data-testid="purchases-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Supplier bills</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Purchases</h1>
        </div>
        <button onClick={() => setAdding(true)} data-testid="add-purchase-btn" className="h-9 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Total Spent</div>
          <div className="mt-2 font-heading font-extrabold text-2xl tabular-nums">{fmtINR(totalSpent, { compact: true })}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[10px] uppercase tracking-widest text-loss font-bold">Credit Due</div>
          <div className="mt-2 font-heading font-extrabold text-2xl tabular-nums text-loss">{fmtINR(totalDue, { compact: true })}</div>
        </Card>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2].map(i => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse-soft" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={Truck} title="No purchases yet" description="Record supplier bills to keep inventory cost & stock in sync." action={
          <button onClick={() => setAdding(true)} className="px-4 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm">Add Purchase</button>
        } />
      ) : (
        <div className="space-y-2" data-testid="purchase-list">
          {list.map((p) => (
            <Card key={p.id} className="p-3" data-testid={`purchase-row-${p.id}`}>
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <div className="font-bold text-sm">{p.supplier_name || "Supplier"}</div>
                  <div className="text-[11px] text-muted-foreground">{fmtDate(p.purchase_date)} · {p.invoice_number || "No invoice"}</div>
                </div>
                <div className="text-right">
                  <div className="font-heading font-bold tabular-nums">{fmtINR(p.total)}</div>
                  <StatusPill status={p.payment_mode} type={p.payment_mode === "Paid" ? "profit" : p.payment_mode === "Credit" ? "loss" : "warning"} />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {(p.items || []).map((it, i) => (
                  <span key={i} className="px-2 py-0.5 rounded-full bg-muted text-[11px] font-bold">{it.name} × {it.qty}</span>
                ))}
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-muted-foreground tabular-nums">
                <span>Subtotal {fmtINR(p.subtotal)} · GST {fmtINR(p.gst_amount)} · Ship {fmtINR(p.shipping_total)}</span>
                <button onClick={() => remove(p)} className="text-muted-foreground hover:text-loss"><Trash2 className="h-3 w-3 inline" /></button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {adding && <AddPurchaseModal onClose={(saved) => { setAdding(false); if (saved) load(); }} businessId={activeBusiness?.id} />}
    </div>
  );
}

function AddPurchaseModal({ onClose, businessId }) {
  const [inv, setInv] = useState([]);
  const [form, setForm] = useState({
    supplier_name: "", supplier_phone: "", supplier_gstin: "",
    invoice_number: "", purchase_date: new Date().toISOString().slice(0, 10),
    items: [{ inventory_id: null, name: "", qty: 1, cost: 0 }],
    shipping_total: 0, other_charges: 0, gst_pct: 0,
    payment_mode: "Paid", amount_paid: 0, notes: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/inventory", { params: { business_id: businessId } }).then((r) => setInv(r.data));
  }, [businessId]);

  const u = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const updItem = (i, k, v) => setForm((f) => ({ ...f, items: f.items.map((it, idx) => idx === i ? { ...it, [k]: v } : it) }));
  const addRow = () => u("items", [...form.items, { inventory_id: null, name: "", qty: 1, cost: 0 }]);
  const rmRow = (i) => u("items", form.items.filter((_, idx) => idx !== i));

  const pickInvForRow = (i, id) => {
    const item = inv.find((x) => x.id === id);
    if (item) {
      updItem(i, "inventory_id", id);
      updItem(i, "name", item.name);
      updItem(i, "cost", Number(item.cost_price));
    } else {
      updItem(i, "inventory_id", null);
    }
  };

  const subtotal = form.items.reduce((s, it) => s + (Number(it.qty) * Number(it.cost)), 0);
  const gstAmt = subtotal * (Number(form.gst_pct) / 100);
  const total = subtotal + Number(form.shipping_total) + Number(form.other_charges) + gstAmt;

  const save = async () => {
    if (!form.items.length || !form.items[0].name) return alert("Add at least one item");
    setSaving(true);
    try {
      await api.post("/purchases", form, { params: { business_id: businessId } });
      onClose(true);
    } catch (e) {
      alert(e.response?.data?.detail || "Failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="purchase-modal">
      <div className="bg-card w-full md:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-heading font-bold text-xl">Add Purchase</div>
          <button onClick={() => onClose(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input value={form.supplier_name} onChange={(e) => u("supplier_name", e.target.value)} placeholder="Supplier name" data-testid="po-supplier" className="h-12 px-3 rounded-lg border border-input bg-card text-sm" />
          <input value={form.supplier_phone} onChange={(e) => u("supplier_phone", e.target.value)} placeholder="Phone" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input value={form.invoice_number} onChange={(e) => u("invoice_number", e.target.value)} placeholder="Invoice #" className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="date" value={form.purchase_date} onChange={(e) => u("purchase_date", e.target.value)} className="h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input value={form.supplier_gstin} onChange={(e) => u("supplier_gstin", e.target.value.toUpperCase())} placeholder="Supplier GSTIN" className="h-12 px-3 rounded-lg border border-input bg-card text-sm uppercase tabular-nums col-span-2" />
        </div>

        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold pt-1">Items</div>
        <div className="space-y-2">
          {form.items.map((it, i) => (
            <div key={i} className="border border-border rounded-lg p-2 space-y-2" data-testid={`po-item-${i}`}>
              {inv.length > 0 && (
                <select value={it.inventory_id || ""} onChange={(e) => pickInvForRow(i, e.target.value)} className="w-full h-10 px-2 rounded-md border border-input bg-card text-xs">
                  <option value="">— New product / Manual —</option>
                  {inv.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </select>
              )}
              <input value={it.name} onChange={(e) => updItem(i, "name", e.target.value)} placeholder="Product name" className="w-full h-10 px-2 rounded-md border border-input bg-card text-sm" />
              <div className="grid grid-cols-3 gap-2">
                <input type="number" value={it.qty} onChange={(e) => updItem(i, "qty", parseFloat(e.target.value) || 0)} placeholder="Qty" className="h-10 px-2 rounded-md border border-input bg-card text-sm tabular-nums" />
                <input type="number" value={it.cost} onChange={(e) => updItem(i, "cost", parseFloat(e.target.value) || 0)} placeholder="Cost ₹" className="h-10 px-2 rounded-md border border-input bg-card text-sm tabular-nums" />
                <button onClick={() => rmRow(i)} className="h-10 rounded-md bg-loss-soft text-loss font-bold text-xs">Remove</button>
              </div>
            </div>
          ))}
          <button onClick={addRow} className="text-xs font-bold text-primary inline-flex items-center gap-1"><Plus className="h-3 w-3" /> Add another item</button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <input type="number" value={form.shipping_total} onChange={(e) => u("shipping_total", parseFloat(e.target.value) || 0)} placeholder="Shipping" className="h-11 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.other_charges} onChange={(e) => u("other_charges", parseFloat(e.target.value) || 0)} placeholder="Other" className="h-11 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
          <input type="number" value={form.gst_pct} onChange={(e) => u("gst_pct", parseFloat(e.target.value) || 0)} placeholder="GST %" className="h-11 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
        </div>

        <Card className="p-3 bg-muted" data-testid="po-totals">
          <div className="flex justify-between text-xs"><span>Subtotal</span><span className="tabular-nums">{fmtINR(subtotal)}</span></div>
          <div className="flex justify-between text-xs"><span>Shipping</span><span className="tabular-nums">{fmtINR(form.shipping_total)}</span></div>
          <div className="flex justify-between text-xs"><span>GST</span><span className="tabular-nums">{fmtINR(gstAmt)}</span></div>
          <div className="flex justify-between font-heading font-bold mt-1 pt-1 border-t border-border"><span>Total</span><span className="tabular-nums">{fmtINR(total)}</span></div>
        </Card>

        <div className="grid grid-cols-3 gap-2">
          {["Paid", "Credit", "Partial"].map((p) => (
            <button key={p} onClick={() => u("payment_mode", p)} className={`h-10 rounded-lg font-bold text-xs border ${form.payment_mode === p ? "bg-primary text-primary-foreground border-primary" : "border-border"}`}>{p}</button>
          ))}
        </div>
        {form.payment_mode === "Partial" && (
          <input type="number" value={form.amount_paid} onChange={(e) => u("amount_paid", parseFloat(e.target.value) || 0)} placeholder="Amount paid" className="w-full h-11 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
        )}

        <button onClick={save} disabled={saving} data-testid="save-purchase-btn" className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save Purchase
        </button>
      </div>
    </div>
  );
}
