import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtPct, fmtShortDate, CHANNEL_COLOR } from "@/lib/format";
import { Card, ChannelBadge, EmptyState } from "@/components/Primitives";
import { TrendingUp, Target, Trophy, BarChart3 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from "recharts";

const PERIODS = [
  { id: "7d", label: "7 Days" },
  { id: "30d", label: "30 Days" },
  { id: "90d", label: "90 Days" },
  { id: "all", label: "All Time" },
];

export default function Analytics() {
  const { activeBusiness } = useAuth();
  const [period, setPeriod] = useState("30d");
  const [trend, setTrend] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [breakEven, setBreakEven] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeBusiness) return;
    setLoading(true);
    Promise.all([
      api.get("/analytics/trend", { params: { business_id: activeBusiness.id, period } }),
      api.get("/analytics/dashboard", { params: { business_id: activeBusiness.id, period } }),
      api.get("/analytics/leaderboard", { params: { business_id: activeBusiness.id, period } }),
      api.get("/analytics/break-even", { params: { business_id: activeBusiness.id } }),
    ])
      .then(([t, d, l, b]) => {
        setTrend(t.data);
        setDashboard(d.data);
        setLeaderboard(l.data);
        setBreakEven(b.data);
      })
      .finally(() => setLoading(false));
  }, [activeBusiness, period]);

  return (
    <div className="space-y-4 animate-fade-up" data-testid="analytics-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Insights</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Analytics</h1>
        </div>
        <select value={period} onChange={(e) => setPeriod(e.target.value)} data-testid="analytics-period" className="h-10 px-3 rounded-lg border border-border bg-card text-sm font-bold">
          {PERIODS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-44 rounded-xl bg-muted animate-pulse-soft" />)}</div>
      ) : (
        <>
          {/* Profit trend */}
          <Card className="p-4" data-testid="trend-card">
            <div className="flex items-center justify-between">
              <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold inline-flex items-center gap-1"><TrendingUp className="h-3 w-3" /> Profit Trend</div>
              <div className="text-xs text-muted-foreground">Daily</div>
            </div>
            <div className="h-48 mt-2" style={{ minHeight: 192 }}>
              {trend.every((d) => d.profit === 0 && d.revenue === 0) ? (
                <div className="h-full grid place-items-center text-sm text-muted-foreground">No orders in this period</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trend} margin={{ top: 8, right: 4, bottom: 4, left: -16 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 9 }} tickFormatter={fmtShortDate} interval="preserveStartEnd" />
                    <YAxis tick={{ fontSize: 9 }} />
                    <Tooltip formatter={(v) => fmtINR(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} labelFormatter={fmtShortDate} />
                    <Bar dataKey="profit" radius={[4, 4, 0, 0]}>
                      {trend.map((d, i) => (
                        <Cell key={i} fill={d.profit >= 0 ? "#16A34A" : "#DC2626"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </Card>

          {/* Channel comparison */}
          <Card className="p-4" data-testid="channel-comparison">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2 inline-flex items-center gap-1"><BarChart3 className="h-3 w-3" /> Channels by revenue</div>
            {dashboard?.channels?.length === 0 ? (
              <div className="text-sm text-muted-foreground py-8 text-center">No data</div>
            ) : (
              <div className="space-y-2">
                {dashboard?.channels?.map((c) => {
                  const max = Math.max(...dashboard.channels.map(x => x.revenue), 1);
                  const pct = (c.revenue / max) * 100;
                  return (
                    <div key={c.channel} className="flex items-center gap-2" data-testid={`ch-comp-${c.channel}`}>
                      <ChannelBadge channel={c.channel} size="sm" />
                      <div className="flex-1">
                        <div className="flex items-baseline justify-between">
                          <div className="text-sm font-bold">{c.channel}</div>
                          <div className="text-xs tabular-nums font-bold">{fmtINR(c.revenue, { compact: true })}</div>
                        </div>
                        <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: CHANNEL_COLOR[c.channel] || "#1E3A8A" }} />
                        </div>
                        <div className={`mt-1 text-[10px] font-bold ${c.profit >= 0 ? "text-profit" : "text-loss"}`}>
                          {fmtINR(c.profit, { showSign: true, compact: true })} ({fmtPct(c.margin_pct)})
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Leaderboard */}
          <Card className="p-4" data-testid="leaderboard">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2 inline-flex items-center gap-1"><Trophy className="h-3 w-3" /> Top products by profit</div>
            {leaderboard.length === 0 ? (
              <div className="text-sm text-muted-foreground py-6 text-center">No orders yet</div>
            ) : (
              <div className="divide-y divide-border">
                {leaderboard.map((p, i) => (
                  <div key={p.product} className="py-2.5 flex items-center gap-3" data-testid={`leader-${i}`}>
                    <div className={`h-7 w-7 rounded-md grid place-items-center font-heading font-bold text-xs ${i === 0 ? "bg-warning text-white" : i === 1 ? "bg-slate-400 text-white" : i === 2 ? "bg-amber-700 text-white" : "bg-muted"}`}>{i + 1}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-sm truncate">{p.product}</div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">{p.orders} orders · {p.units} units · {fmtINR(p.revenue, { compact: true })}</div>
                    </div>
                    <div className={`font-heading font-bold tabular-nums ${p.profit >= 0 ? "text-profit" : "text-loss"}`}>{fmtINR(p.profit, { showSign: true, compact: true })}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Break even */}
          <Card className="p-4" data-testid="break-even-card">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2 inline-flex items-center gap-1"><Target className="h-3 w-3" /> Break-even tracker</div>
            {!breakEven || breakEven.fixed_monthly_costs === 0 ? (
              <div className="text-sm text-muted-foreground">Set your fixed monthly costs in Settings to track break-even.</div>
            ) : breakEven.orders_needed === -1 ? (
              <div>
                <div className="font-heading font-bold text-lg text-loss">Loss per order on average</div>
                <div className="text-sm text-muted-foreground mt-1">Increase pricing or reduce costs to reach break-even.</div>
              </div>
            ) : (
              <div>
                <div className="font-heading font-bold text-2xl tabular-nums">{breakEven.orders_needed} <span className="text-sm font-medium text-muted-foreground">orders/month</span></div>
                <div className="text-xs text-muted-foreground tabular-nums mt-1">to cover {fmtINR(breakEven.fixed_monthly_costs)} · avg profit/order {fmtINR(breakEven.avg_profit_per_order)}</div>
                <div className="mt-3 h-2 rounded-full bg-muted overflow-hidden">
                  <div className={`h-full ${breakEven.covered ? "bg-profit" : "bg-warning"}`} style={{ width: `${Math.min(100, (breakEven.orders_done / breakEven.orders_needed) * 100)}%` }} />
                </div>
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Done: <b className="tabular-nums">{breakEven.orders_done}</b></span>
                  <span className={`font-bold ${breakEven.covered ? "text-profit" : "text-warn"}`}>
                    {breakEven.covered ? "Break-even reached 🎉" : `${breakEven.remaining_orders} more to go`}
                  </span>
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
