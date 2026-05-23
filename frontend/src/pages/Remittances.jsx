import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtDate, CHANNELS, CHANNEL_COLOR } from "@/lib/format";
import { Card, ChannelBadge, StatusPill, EmptyState } from "@/components/Primitives";
import { Plus, Wallet, X, Save, Loader2, CheckCircle2, Clock, Trash2, Check, AlertCircle, ChevronDown, ChevronUp } from "lucide-react";

// Compute expected net COD remittance for an order
function expectedRemittance(order) {
  const revenue = Number(order.revenue || 0);
  const codFee = Number(order.cod_fee || 0);
  const platformFee = Number(order.platform_fee || 0);
  const shipping = Number(order.shipping || 0);
  const returns = Number(order.returns || 0);
  const other = Number(order.other_deductions || 0);
  // Aggregator deducts: COD fee, platform fee, shipping (if borne by seller), returns, other charges before remitting
  return Math.max(0, revenue - codFee - platformFee - shipping - returns - other);
}

export default function Remittances() {
  const { activeBusiness } = useAuth();
  const [list, setList] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [prefill, setPrefill] = useState(null);
  const [expanded, setExpanded] = useState({});

  const load = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    const [rRem, rOrd] = await Promise.all([
      api.get("/remittances", { params: { business_id: activeBusiness.id } }),
      api.get("/orders", { params: { business_id: activeBusiness.id, limit: 1000 } }),
    ]);
    setList(rRem.data);
    setOrders(rOrd.data);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [activeBusiness]);

  const totalPending = list.filter((r) => r.status === "Pending").reduce((s, r) => s + Number(r.amount), 0);
  const totalReceived = list.filter((r) => r.status === "Received").reduce((s, r) => s + Number(r.amount), 0);

  // Group COD orders by channel — these are orders that *could* still be due as remittance
  const codByChannel = useMemo(() => {
    const codOrders = orders.filter((o) => o.payment_type === "COD");
    const byChannel = {};
    for (const o of codOrders) {
      const ch = o.channel || "Other";
      if (!byChannel[ch]) byChannel[ch] = { orders: [], totalGross: 0, totalExpected: 0 };
      const exp = expectedRemittance(o);
      byChannel[ch].orders.push({ ...o, expected: exp });
      byChannel[ch].totalGross += Number(o.revenue || 0);
      byChannel[ch].totalExpected += exp;
    }
    // Subtract received remittances per channel (rough heuristic)
    for (const ch of Object.keys(byChannel)) {
      const recvForCh = list.filter((r) => r.channel === ch && r.status === "Received").reduce((s, r) => s + Number(r.amount), 0);
      byChannel[ch].received = recvForCh;
      byChannel[ch].outstanding = Math.max(0, byChannel[ch].totalExpected - recvForCh);
    }
    return Object.entries(byChannel)
      .map(([channel, v]) => ({ channel, ...v }))
      .filter((x) => x.orders.length > 0)
      .sort((a, b) => b.outstanding - a.outstanding);
  }, [orders, list]);

  const toggle = async (r) => {
    await api.post(`/remittances/${r.id}/toggle`, {}, { params: { business_id: activeBusiness.id } });
    load();
  };

  const remove = async (r) => {
    if (!window.confirm("Delete this remittance entry?")) return;
    await api.delete(`/remittances/${r.id}`, { params: { business_id: activeBusiness.id } });
    load();
  };

  const startRemittance = (channel, amount) => {
    setPrefill({ channel, amount });
    setAdding(true);
  };

  return (
    <div className="space-y-4 animate-fade-up" data-testid="remittances-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">COD Tracking</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Remittances</h1>
        </div>
        <button onClick={() => { setPrefill(null); setAdding(true); }} data-testid="add-remit-btn" className="h-9 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm inline-flex items-center gap-1.5">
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

      {/* Pending COD orders grouped by channel */}
      {codByChannel.length > 0 && (
        <Card className="overflow-hidden" data-testid="cod-pending-orders">
          <div className="px-4 py-3 border-b border-border flex items-center gap-2 bg-muted/50">
            <AlertCircle className="h-4 w-4 text-warn" />
            <div className="flex-1">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">COD Orders Awaiting Remittance</div>
              <div className="text-[11px] text-muted-foreground">Tap a channel to log the remittance received</div>
            </div>
          </div>
          <div className="divide-y divide-border">
            {codByChannel.map((ch) => {
              const isExp = !!expanded[ch.channel];
              const isFullyReceived = ch.outstanding === 0;
              return (
                <div key={ch.channel} data-testid={`cod-channel-${ch.channel}`}>
                  <button onClick={() => setExpanded((e) => ({ ...e, [ch.channel]: !e[ch.channel] }))} className="w-full px-4 py-3 flex items-center gap-3 hover:bg-muted text-left">
                    <ChannelBadge channel={ch.channel} size="md" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <div className="font-bold text-sm">{ch.channel}</div>
                        <span className="px-1.5 rounded-md bg-muted text-[10px] font-bold tabular-nums">{ch.orders.length} orders</span>
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                        Customer paid: {fmtINR(ch.totalGross, { compact: true })}
                        {ch.received > 0 ? ` · Received: ${fmtINR(ch.received, { compact: true })}` : ""}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[9px] uppercase tracking-wider text-muted-foreground font-bold">Expected Net</div>
                      <div className={`font-heading font-bold tabular-nums ${isFullyReceived ? "text-profit" : "text-warn"}`} data-testid={`cod-expected-${ch.channel}`}>
                        {fmtINR(ch.outstanding, { compact: true })}
                      </div>
                    </div>
                    {isExp ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  {isExp && (
                    <div className="bg-muted/30 px-4 py-2 space-y-1.5">
                      {ch.orders.map((o) => (
                        <div key={o.id} className="flex items-center gap-2 py-1.5 text-xs" data-testid={`cod-order-${o.id}`}>
                          <div className="flex-1 min-w-0">
                            <div className="font-bold truncate">{o.product_name}</div>
                            <div className="text-[10px] text-muted-foreground tabular-nums">{fmtDate(o.order_date)} · Qty {o.qty} · Customer paid {fmtINR(o.revenue, { compact: true })}</div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="text-[10px] text-muted-foreground">expected</div>
                            <div className="font-bold tabular-nums text-warn">{fmtINR(o.expected, { compact: true })}</div>
                          </div>
                        </div>
                      ))}
                      <button
                        onClick={() => startRemittance(ch.channel, ch.outstanding)}
                        disabled={ch.outstanding === 0}
                        data-testid={`log-remit-${ch.channel}`}
                        className="w-full mt-2 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-xs inline-flex items-center justify-center gap-1 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" /> Log {fmtINR(ch.outstanding, { compact: true })} as received
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Logged remittances list */}
      <div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">Logged Remittances</div>
        {loading ? (
          <div className="space-y-2">{[1,2].map(i => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse-soft" />)}</div>
        ) : list.length === 0 ? (
          <EmptyState icon={Wallet} title="No remittance entries yet" description="When an aggregator pays you for your COD orders, log it here." action={
            <button onClick={() => { setPrefill(null); setAdding(true); }} className="px-4 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm">Add Remittance</button>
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
      </div>

      {adding && <AddRemitModal onClose={(saved) => { setAdding(false); setPrefill(null); if (saved) load(); }} businessId={activeBusiness?.id} prefill={prefill} />}
    </div>
  );
}

function AddRemitModal({ onClose, businessId, prefill }) {
  const [channel, setChannel] = useState(prefill?.channel || "Meesho");
  const [amount, setAmount] = useState(prefill?.amount ? String(prefill.amount.toFixed(2)) : "");
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState(prefill?.amount ? "Received" : "Pending");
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
      <div className="bg-card w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 space-y-3 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{prefill ? "Logging from pending" : "Manual entry"}</div>
            <div className="font-heading font-bold text-xl">Add Remittance</div>
          </div>
          <button onClick={() => onClose(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>

        {prefill && (
          <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs">
            <div className="font-bold text-primary">Pre-filled from {prefill.channel} COD orders</div>
            <div className="text-muted-foreground mt-0.5">You can edit the amount below if the aggregator paid a different number.</div>
          </div>
        )}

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
