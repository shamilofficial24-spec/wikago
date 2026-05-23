import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtDate, CHANNELS } from "@/lib/format";
import { Card, ChannelBadge, StatusPill, EmptyState } from "@/components/Primitives";
import { Plus, Wallet, X, Save, Loader2, CheckCircle2, Clock, Trash2 } from "lucide-react";

export default function Remittances() {
  const { activeBusiness } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  const load = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    const r = await api.get("/remittances", { params: { business_id: activeBusiness.id } });
    setList(r.data);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [activeBusiness]);

  const totalPending = list.filter((r) => r.status === "Pending").reduce((s, r) => s + Number(r.amount), 0);
  const totalReceived = list.filter((r) => r.status === "Received").reduce((s, r) => s + Number(r.amount), 0);

  const toggle = async (r) => {
    await api.post(`/remittances/${r.id}/toggle`, {}, { params: { business_id: activeBusiness.id } });
    load();
  };

  const remove = async (r) => {
    if (!window.confirm("Delete this remittance entry?")) return;
    await api.delete(`/remittances/${r.id}`, { params: { business_id: activeBusiness.id } });
    load();
  };

  return (
    <div className="space-y-4 animate-fade-up" data-testid="remittances-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">COD Tracking</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Remittances</h1>
        </div>
        <button onClick={() => setAdding(true)} data-testid="add-remit-btn" className="h-9 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4" data-testid="remit-pending">
          <div className="flex items-center justify-between">
            <Clock className="h-4 w-4 text-warn" />
            <div className="text-[10px] uppercase tracking-widest text-warn font-bold">Pending</div>
          </div>
          <div className="mt-2 font-heading font-extrabold text-2xl tabular-nums text-warn">{fmtINR(totalPending, { compact: true })}</div>
        </Card>
        <Card className="p-4" data-testid="remit-received">
          <div className="flex items-center justify-between">
            <CheckCircle2 className="h-4 w-4 text-profit" />
            <div className="text-[10px] uppercase tracking-widest text-profit font-bold">Received</div>
          </div>
          <div className="mt-2 font-heading font-extrabold text-2xl tabular-nums text-profit">{fmtINR(totalReceived, { compact: true })}</div>
        </Card>
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2].map(i => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse-soft" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={Wallet} title="No remittance entries" description="Track COD payouts from Meesho, Amazon, Shiprocket and more." action={
          <button onClick={() => setAdding(true)} className="px-4 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm">Add Remittance</button>
        } />
      ) : (
        <div className="space-y-2" data-testid="remit-list">
          {list.map((r) => (
            <Card key={r.id} className="p-3 flex items-center gap-3" data-testid={`remit-row-${r.id}`}>
              <ChannelBadge channel={r.channel} size="md" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="font-bold text-sm">{r.channel}</div>
                  <StatusPill status={r.status} type={r.status === "Received" ? "profit" : "warning"} />
                </div>
                <div className="text-[11px] text-muted-foreground tabular-nums">
                  {fmtDate(r.remit_date)} {r.reference ? `· ${r.reference}` : ""}
                </div>
              </div>
              <div className="text-right">
                <div className="font-heading font-bold tabular-nums">{fmtINR(r.amount)}</div>
                <div className="flex gap-1.5 mt-1">
                  <button onClick={() => toggle(r)} data-testid={`toggle-${r.id}`} className="text-[10px] font-bold text-primary">Mark {r.status === "Pending" ? "received" : "pending"}</button>
                  <button onClick={() => remove(r)} className="text-[10px] text-muted-foreground hover:text-loss"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {adding && <AddRemitModal onClose={(saved) => { setAdding(false); if (saved) load(); }} businessId={activeBusiness?.id} />}
    </div>
  );
}

function AddRemitModal({ onClose, businessId }) {
  const [channel, setChannel] = useState("Meesho");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState("Pending");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!amount) return alert("Amount required");
    setSaving(true);
    try {
      await api.post("/remittances", { channel, amount: parseFloat(amount), reference, status, notes }, { params: { business_id: businessId } });
      onClose(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="remit-modal">
      <div className="bg-card w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-heading font-bold text-xl">Add Remittance</div>
          <button onClick={() => onClose(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CHANNELS.map((c) => (
            <button key={c.id} onClick={() => setChannel(c.id)} className={`px-3 h-8 rounded-full text-xs font-bold border ${channel === c.id ? "text-white border-transparent" : "border-border bg-card text-muted-foreground"}`} style={channel === c.id ? { backgroundColor: c.color } : {}}>{c.id}</button>
          ))}
        </div>
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" data-testid="remit-amount" className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums font-bold" />
        <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="UTR / Reference" data-testid="remit-ref" className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums" />
        <div className="grid grid-cols-2 gap-2">
          {["Pending", "Received"].map((s) => (
            <button key={s} onClick={() => setStatus(s)} className={`h-11 rounded-lg font-bold text-sm border ${status === s ? (s === "Received" ? "bg-profit-soft border-profit text-profit" : "bg-warn-soft border-warning text-warn") : "bg-card border-border text-muted-foreground"}`}>{s}</button>
          ))}
        </div>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes" rows={2} className="w-full px-3 py-2 rounded-lg border border-input bg-card text-sm" />
        <button onClick={save} disabled={saving} data-testid="save-remit-btn" className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
        </button>
      </div>
    </div>
  );
}
