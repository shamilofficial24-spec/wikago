import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtDate, CHANNELS } from "@/lib/format";
import { Card, ChannelBadge, StatusPill, EmptyState } from "@/components/Primitives";
import { Search, Filter, Plus, Download, X, Trash2, ShoppingCart, RotateCcw } from "lucide-react";

const PAYMENT_TYPES = ["All", "COD", "Prepaid"];

export default function Entries() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [channelFilter, setChannelFilter] = useState("All");
  const [paymentFilter, setPaymentFilter] = useState("All");
  const [profitFilter, setProfitFilter] = useState("all"); // all|profit|loss
  const [showFilters, setShowFilters] = useState(false);

  const load = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    try {
      const r = await api.get("/orders", { params: { business_id: activeBusiness.id } });
      setOrders(r.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [activeBusiness]);

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (ql) {
        const hay = `${o.product_name} ${o.channel} ${o.notes || ""} ${o.awb || ""} ${o.courier || ""} ${o.customer_name || ""}`.toLowerCase();
        if (!hay.includes(ql)) return false;
      }
      if (channelFilter !== "All" && o.channel !== channelFilter) return false;
      if (paymentFilter !== "All" && o.payment_type !== paymentFilter) return false;
      if (profitFilter === "profit" && Number(o.net_profit) <= 0) return false;
      if (profitFilter === "loss" && Number(o.net_profit) >= 0) return false;
      return true;
    });
  }, [orders, q, channelFilter, paymentFilter, profitFilter]);

  const deleteOrder = async (o) => {
    if (!window.confirm(`Delete order "${o.product_name}"?`)) return;
    await api.delete(`/orders/${o.id}`, { params: { business_id: activeBusiness.id } });
    load();
  };

  const exportCsv = () => {
    const url = `${api.defaults.baseURL}/export/orders.csv?business_id=${activeBusiness.id}`;
    window.open(url, "_blank");
  };

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, o) => ({
        revenue: acc.revenue + Number(o.revenue),
        profit: acc.profit + Number(o.net_profit),
        count: acc.count + 1,
      }),
      { revenue: 0, profit: 0, count: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-4 animate-fade-up" data-testid="entries-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">All</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Orders</h1>
        </div>
        <div className="flex gap-2">
          <button onClick={exportCsv} data-testid="export-orders-btn" className="h-9 w-9 rounded-lg border border-border bg-card hover:bg-muted grid place-items-center">
            <Download className="h-4 w-4" />
          </button>
          <button onClick={() => navigate("/add")} data-testid="add-order-fab" className="h-9 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm inline-flex items-center gap-1.5 active:scale-95">
            <Plus className="h-4 w-4" /> Add Order
          </button>
        </div>
      </div>

      {/* Search + filter row */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search product, channel, AWB, notes..."
            data-testid="entries-search"
            className="w-full h-11 pl-9 pr-3 rounded-lg border border-border bg-card text-sm font-medium"
          />
        </div>
        <button onClick={() => setShowFilters((v) => !v)} data-testid="entries-filter-btn" className={`h-11 px-3 rounded-lg border ${showFilters ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card"} font-bold text-sm inline-flex items-center gap-1.5`}>
          <Filter className="h-4 w-4" /> Filter
        </button>
      </div>

      {showFilters && (
        <Card className="p-3 space-y-3" data-testid="entries-filter-panel">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1.5">Channel</div>
            <div className="flex flex-wrap gap-1.5">
              {["All", ...CHANNELS.map((c) => c.id)].map((c) => (
                <button
                  key={c}
                  onClick={() => setChannelFilter(c)}
                  data-testid={`filter-channel-${c}`}
                  className={`px-3 h-8 rounded-full text-xs font-bold border ${channelFilter === c ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card text-muted-foreground"}`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1.5">Payment</div>
              <div className="flex gap-1.5">
                {PAYMENT_TYPES.map((p) => (
                  <button key={p} onClick={() => setPaymentFilter(p)} className={`px-3 h-8 rounded-full text-xs font-bold border flex-1 ${paymentFilter === p ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card"}`}>{p}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1.5">Result</div>
              <div className="flex gap-1.5">
                {[["all", "All"], ["profit", "Profit"], ["loss", "Loss"]].map(([k, l]) => (
                  <button key={k} onClick={() => setProfitFilter(k)} className={`px-3 h-8 rounded-full text-xs font-bold border flex-1 ${profitFilter === k ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card"}`}>{l}</button>
                ))}
              </div>
            </div>
          </div>
          <button onClick={() => { setChannelFilter("All"); setPaymentFilter("All"); setProfitFilter("all"); setQ(""); }} className="text-xs font-bold text-muted-foreground inline-flex items-center gap-1">
            <RotateCcw className="h-3 w-3" /> Reset all
          </button>
        </Card>
      )}

      {/* Totals strip */}
      {filtered.length > 0 && (
        <Card className="px-4 py-3 flex items-center justify-between" data-testid="entries-totals">
          <div className="text-xs">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{filtered.length} orders</div>
            <div className="font-bold tabular-nums text-sm">{fmtINR(totals.revenue)}</div>
          </div>
          <div className={`text-right ${totals.profit >= 0 ? "text-profit" : "text-loss"}`}>
            <div className="text-[10px] uppercase tracking-widest font-bold opacity-80">Net Profit</div>
            <div className="font-heading font-bold tabular-nums text-xl">{fmtINR(totals.profit, { showSign: true })}</div>
          </div>
        </Card>
      )}

      {/* List */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => <div key={i} className="h-20 rounded-xl bg-muted animate-pulse-soft" />)}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={ShoppingCart} title="No orders" description="Tap Add Order to log your first sale." action={
          <button onClick={() => navigate("/add")} className="px-4 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm">Add Order</button>
        } />
      ) : (
        <div className="space-y-2" data-testid="entries-list">
          {filtered.map((o) => (
            <Card key={o.id} className="p-3 flex items-center gap-3" data-testid={`entry-row-${o.id}`}>
              <ChannelBadge channel={o.channel} size="md" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="font-bold text-sm truncate">{o.product_name}</div>
                  <StatusPill status={o.payment_type} type={o.payment_type === "COD" ? "warning" : "primary"} />
                </div>
                <div className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                  {fmtDate(o.order_date)} · Qty {o.qty} · {fmtINR(o.revenue)}
                </div>
              </div>
              <div className="text-right">
                <div className={`font-heading font-bold tabular-nums ${o.net_profit >= 0 ? "text-profit" : "text-loss"}`}>
                  {fmtINR(o.net_profit, { showSign: true })}
                </div>
                <button onClick={() => deleteOrder(o)} data-testid={`delete-order-${o.id}`} className="mt-0.5 text-[10px] text-muted-foreground hover:text-loss inline-flex items-center gap-0.5">
                  <Trash2 className="h-3 w-3" /> delete
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
