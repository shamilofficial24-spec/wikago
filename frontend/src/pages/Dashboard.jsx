import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtPct, CHANNEL_COLOR } from "@/lib/format";
import { Card, StatCard, ChannelBadge, EmptyState } from "@/components/Primitives";
import { TrendingUp, TrendingDown, Package, AlertTriangle, ShoppingCart, IndianRupee, Wallet, Inbox, Truck, Zap, Plus, X, Save, Loader2, ListChecks, BarChart3, Receipt, PieChart, Settings as SettingsIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import ShareSummary from "@/components/ShareSummary";

const PERIODS = [
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "90d", label: "90D" },
  { id: "all", label: "All" },
];

export default function Dashboard() {
  const { activeBusiness } = useAuth();
  const navigate = useNavigate();
  const [period, setPeriod] = useState("30d");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastOrder, setLastOrder] = useState(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);

  useEffect(() => {
    if (!activeBusiness) return;
    setLoading(true);
    api.get("/analytics/dashboard", { params: { business_id: activeBusiness.id, period } })
      .then((r) => setData(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
    // Fetch last order for Quick Add
    api.get("/orders", { params: { business_id: activeBusiness.id, limit: 1 } })
      .then((r) => setLastOrder(r.data?.[0] || null))
      .catch(() => {});
  }, [activeBusiness, period]);

  if (loading || !data) {
    return (
      <div className="space-y-3 animate-pulse-soft">
        <div className="h-32 rounded-xl bg-muted" />
        <div className="grid grid-cols-2 gap-3">
          <div className="h-24 rounded-xl bg-muted" />
          <div className="h-24 rounded-xl bg-muted" />
        </div>
      </div>
    );
  }

  const kpi = data.kpi;
  const isProfit = kpi.net_profit >= 0;

  return (
    <div className="space-y-5 animate-fade-up" data-testid="dashboard-page">
      {/* Period filter */}
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Performance</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Dashboard</h1>
        </div>
        <div className="flex items-center gap-1.5">
          <ShareSummary data={data} businessName={activeBusiness?.name || "Business"} />
          <div className="inline-flex bg-muted rounded-lg p-0.5 gap-0.5">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id)}
                data-testid={`period-${p.id}`}
                className={`px-2.5 py-1.5 rounded-md text-xs font-bold transition ${
                  period === p.id ? "bg-card shadow-sm text-foreground" : "text-muted-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Quick action row */}
      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => navigate("/add")} data-testid="dash-add-order" className="h-12 rounded-xl bg-primary text-primary-foreground font-bold text-xs inline-flex items-center justify-center gap-1 active:scale-[0.98] transition">
          <Plus className="h-4 w-4" /> Add Order
        </button>
        <button onClick={() => navigate("/pos")} data-testid="dash-pos" className="h-12 rounded-xl bg-foreground text-background font-bold text-xs inline-flex items-center justify-center gap-1 active:scale-[0.98] transition">
          <ShoppingCart className="h-4 w-4" /> POS Sale
        </button>
        <button onClick={() => setShowQuickAdd(true)} disabled={!lastOrder} data-testid="dash-quick-add" className="h-12 rounded-xl border border-border bg-card font-bold text-xs inline-flex items-center justify-center gap-1 active:scale-[0.98] transition disabled:opacity-50">
          <Zap className="h-4 w-4 text-warning" /> Quick
        </button>
      </div>

      {/* Quick access grid — all features one tap away */}
      <div data-testid="quick-access-grid">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">Quick Access</div>
        <div className="grid grid-cols-4 gap-2">
          <QuickTile to="/pos" icon={ShoppingCart} label="POS Sale" color="primary" testid="qa-pos" />
          <QuickTile to="/entries" icon={ListChecks} label="Orders" color="indigo" testid="qa-orders" />
          <QuickTile to="/inventory" icon={Package} label="Inventory" color="emerald" testid="qa-inventory" badge={data.inventory.low_stock + data.inventory.out_of_stock || null} badgeTone="warning" />
          <QuickTile to="/remittances" icon={Wallet} label="COD" color="amber" testid="qa-remit" badge={data.remittances.pending > 0 ? "!" : null} badgeTone="warning" />
          <QuickTile to="/purchases" icon={Truck} label="Purchase" color="sky" testid="qa-purchase" />
          <QuickTile to="/misc" icon={Receipt} label="Income / Expense" color="rose" testid="qa-misc" />
          <QuickTile to="/analytics" icon={BarChart3} label="Analytics" color="violet" testid="qa-analytics" />
          <QuickTile to="/finance" icon={PieChart} label="Finance" color="profit" testid="qa-finance" />
        </div>
      </div>

      {/* Hero Net Profit */}
      <Card className="p-5 overflow-hidden relative" data-testid="hero-pnl">
        <div className={`absolute inset-x-0 top-0 h-1 ${isProfit ? "bg-profit" : "bg-loss"}`} />
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
          Net Profit · {data.start} → {data.end}
        </div>
        <div className="mt-2 flex items-end gap-3 flex-wrap">
          <div className={`font-heading font-extrabold text-4xl tracking-tighter tabular-nums ${isProfit ? "text-profit" : "text-loss"}`}>
            {fmtINR(kpi.net_profit, { showSign: true })}
          </div>
          <div className={`mb-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${isProfit ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss"}`}>
            {isProfit ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {fmtPct(kpi.margin_pct)} margin
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <div>
            <div className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Revenue</div>
            <div className="font-bold tabular-nums mt-0.5">{fmtINR(kpi.revenue, { compact: true })}</div>
          </div>
          <div>
            <div className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Costs</div>
            <div className="font-bold tabular-nums mt-0.5">{fmtINR(kpi.total_cost, { compact: true })}</div>
          </div>
          <div>
            <div className="text-muted-foreground uppercase tracking-wider text-[10px] font-bold">Orders</div>
            <div className="font-bold tabular-nums mt-0.5">{kpi.orders_count}</div>
          </div>
        </div>
        <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
          <div
            className={`h-full ${isProfit ? "bg-profit" : "bg-loss"}`}
            style={{ width: `${Math.min(100, Math.abs(kpi.margin_pct))}%` }}
          />
        </div>
      </Card>

      {/* COD remittance + Avg profit */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="COD Pending"
          value={fmtINR(data.remittances.pending, { compact: true })}
          sub={`${fmtINR(data.remittances.received, { compact: true })} received`}
          tone="warning"
          testid="stat-cod-pending"
        />
        <StatCard
          label="Avg Profit/Order"
          value={fmtINR(kpi.avg_profit_per_order, { compact: true })}
          sub={`${kpi.units_sold} units sold`}
          tone={kpi.avg_profit_per_order >= 0 ? "profit" : "loss"}
          testid="stat-avg-profit"
        />
      </div>

      {/* Sales by channel */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Sales by channel</div>
          <Link to="/analytics" className="text-xs font-bold text-primary">View all →</Link>
        </div>
        {data.channels.length === 0 ? (
          <EmptyState icon={ShoppingCart} title="No orders yet" description="Add your first order to see channel insights here." />
        ) : (
          <div className="grid grid-cols-2 gap-3" data-testid="channel-cards">
            {data.channels.slice(0, 6).map((c) => (
              <Card key={c.channel} className="p-3" data-testid={`channel-card-${c.channel}`}>
                <div className="flex items-center justify-between">
                  <ChannelBadge channel={c.channel} size="md" />
                  <div className={`text-[10px] font-bold ${c.profit >= 0 ? "text-profit" : "text-loss"}`}>{fmtPct(c.margin_pct)}</div>
                </div>
                <div className="mt-2 font-heading font-bold text-sm">{c.channel}</div>
                <div className="mt-1 flex items-end justify-between">
                  <div>
                    <div className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Revenue</div>
                    <div className="font-bold tabular-nums text-sm">{fmtINR(c.revenue, { compact: true })}</div>
                  </div>
                  <div className={`text-xs font-bold tabular-nums ${c.profit >= 0 ? "text-profit" : "text-loss"}`}>
                    {fmtINR(c.profit, { showSign: true, compact: true })}
                  </div>
                </div>
                <div className="mt-1 text-[10px] text-muted-foreground">{c.orders} orders</div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Payment split */}
      <Card className="p-4" data-testid="payment-split-card">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">Payment Split</div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-warn-soft p-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-warn">COD</div>
              <Wallet className="h-4 w-4 text-warn" />
            </div>
            <div className="mt-2 font-heading font-bold text-xl tabular-nums">{fmtINR(data.payment_split.cod.revenue, { compact: true })}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">{data.payment_split.cod.orders} orders</div>
          </div>
          <div className="rounded-lg bg-profit-soft p-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-profit">Prepaid</div>
              <IndianRupee className="h-4 w-4 text-profit" />
            </div>
            <div className="mt-2 font-heading font-bold text-xl tabular-nums">{fmtINR(data.payment_split.prepaid.revenue, { compact: true })}</div>
            <div className="text-[10px] text-muted-foreground mt-0.5">{data.payment_split.prepaid.orders} orders</div>
          </div>
        </div>
      </Card>

      {/* Inventory & Purchases */}
      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4" data-testid="inventory-stat-card">
          <Package className="h-4 w-4 text-muted-foreground" />
          <div className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Inventory</div>
          <div className="mt-1 font-heading font-bold text-2xl tabular-nums">{data.inventory.count}</div>
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">{fmtINR(data.inventory.value, { compact: true })} value</div>
          {data.inventory.low_stock + data.inventory.out_of_stock > 0 && (
            <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-warn-soft text-warn text-[10px] font-bold">
              <AlertTriangle className="h-3 w-3" /> {data.inventory.low_stock + data.inventory.out_of_stock} need restock
            </div>
          )}
        </Card>
        <Card className="p-4" data-testid="purchases-stat-card">
          <Truck className="h-4 w-4 text-muted-foreground" />
          <div className="mt-2 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Purchases</div>
          <div className="mt-1 font-heading font-bold text-2xl tabular-nums">{data.purchases.count}</div>
          <div className="mt-1 text-xs text-muted-foreground tabular-nums">{fmtINR(data.purchases.total, { compact: true })} spent</div>
          {data.purchases.credit_due > 0 && (
            <div className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-loss-soft text-loss text-[10px] font-bold">
              {fmtINR(data.purchases.credit_due, { compact: true })} due
            </div>
          )}
        </Card>
      </div>

      {/* Cost breakdown */}
      <Card className="p-4" data-testid="cost-breakdown-card">
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">Cost breakdown</div>
        <div className="divide-y divide-border text-sm">
          {[
            ["Product Cost", data.breakdown.product_cost],
            ["Shipping (COD)", data.breakdown.cod_shipping],
            ["Shipping (Prepaid)", data.breakdown.prepaid_shipping],
            ["COD Fees", data.breakdown.cod_fees],
            ["Platform Fees", data.breakdown.platform_fees],
            ["Ad Spend", data.breakdown.ad_spend],
            ["Returns", data.breakdown.returns],
            ["Other Misc Expense", data.breakdown.misc_expense],
          ].filter(([, v]) => v > 0).map(([k, v]) => (
            <div key={k} className="flex justify-between py-2">
              <span className="text-muted-foreground">{k}</span>
              <span className="font-bold tabular-nums">{fmtINR(v)}</span>
            </div>
          ))}
        </div>
      </Card>

      {showQuickAdd && lastOrder && (
        <QuickAddModal lastOrder={lastOrder} businessId={activeBusiness.id} onClose={(saved) => {
          setShowQuickAdd(false);
          if (saved) {
            // Refresh
            api.get("/analytics/dashboard", { params: { business_id: activeBusiness.id, period } }).then((r) => setData(r.data));
            api.get("/orders", { params: { business_id: activeBusiness.id, limit: 1 } }).then((r) => setLastOrder(r.data?.[0] || null));
          }
        }} />
      )}
    </div>
  );
}

function QuickTile({ to, icon: Icon, label, color = "indigo", testid, badge, badgeTone }) {
  const colorMap = {
    primary: "bg-primary text-primary-foreground",
    indigo: "bg-indigo-100 text-indigo-700",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-700",
    sky: "bg-sky-100 text-sky-700",
    rose: "bg-rose-100 text-rose-700",
    violet: "bg-violet-100 text-violet-700",
    profit: "bg-profit-soft text-profit",
    slate: "bg-slate-100 text-slate-700",
  };
  const badgeColor = badgeTone === "warning" ? "bg-warning" : "bg-loss";
  return (
    <Link to={to} data-testid={testid} className="relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl bg-card border border-border active:scale-95 transition">
      <div className={`h-10 w-10 rounded-lg grid place-items-center ${colorMap[color] || colorMap.indigo}`}>
        <Icon className="h-5 w-5" strokeWidth={2} />
      </div>
      <div className="text-[10px] font-bold text-center leading-tight">{label}</div>
      {badge ? (
        <span className={`absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full ${badgeColor} text-white text-[10px] font-bold grid place-items-center`}>
          {badge}
        </span>
      ) : null}
    </Link>
  );
}


function QuickAddModal({ lastOrder, businessId, onClose }) {
  const [qty, setQty] = useState(lastOrder.qty || 1);
  const [paymentType, setPaymentType] = useState(lastOrder.payment_type || "COD");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...lastOrder, qty, payment_type: paymentType };
      delete payload.id; delete payload.created_at; delete payload.updated_at; delete payload.business_id;
      delete payload.revenue; delete payload.total_cost; delete payload.net_profit; delete payload.order_date;
      await api.post("/orders", payload, { params: { business_id: businessId } });
      onClose(true);
    } catch (e) {
      alert(e.response?.data?.detail || "Failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="quick-add-modal">
      <div className="bg-card w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold inline-flex items-center gap-1"><Zap className="h-3 w-3 text-warning" /> Quick Add</div>
            <div className="font-heading font-bold text-xl">Repeat last order</div>
          </div>
          <button onClick={() => onClose(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>

        <div className="p-3 rounded-lg bg-muted">
          <div className="flex items-center gap-2">
            <ChannelBadge channel={lastOrder.channel} size="sm" />
            <div className="flex-1">
              <div className="font-bold text-sm truncate">{lastOrder.product_name}</div>
              <div className="text-[11px] text-muted-foreground tabular-nums">{lastOrder.channel} · ₹{lastOrder.selling_price} / unit</div>
            </div>
          </div>
        </div>

        <div>
          <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Quantity</div>
          <div className="mt-1 flex items-center gap-2">
            <button onClick={() => setQty(Math.max(1, qty - 1))} className="h-11 w-11 rounded-lg bg-muted font-bold text-lg">−</button>
            <input type="number" value={qty} onChange={(e) => setQty(Math.max(1, parseInt(e.target.value) || 1))} data-testid="quick-qty" className="flex-1 h-11 text-center font-heading font-bold text-xl tabular-nums rounded-lg border border-input bg-card" />
            <button onClick={() => setQty(qty + 1)} className="h-11 w-11 rounded-lg bg-muted font-bold text-lg">+</button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => setPaymentType("COD")} className={`h-11 rounded-lg font-bold text-sm border ${paymentType === "COD" ? "bg-warn-soft border-warning text-warn" : "bg-card border-border text-muted-foreground"}`} data-testid="quick-cod">COD</button>
          <button onClick={() => setPaymentType("Prepaid")} className={`h-11 rounded-lg font-bold text-sm border ${paymentType === "Prepaid" ? "bg-profit-soft border-profit text-profit" : "bg-card border-border text-muted-foreground"}`} data-testid="quick-prepaid">Prepaid</button>
        </div>

        <button onClick={save} disabled={saving} data-testid="quick-add-save" className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save order
        </button>
      </div>
    </div>
  );
}
