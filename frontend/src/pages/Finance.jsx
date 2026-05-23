import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtPct, CHANNEL_COLOR } from "@/lib/format";
import { Card } from "@/components/Primitives";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { CalendarRange, TrendingUp, TrendingDown } from "lucide-react";

const QUICK_RANGES = [
  { id: "today", label: "Today" },
  { id: "week", label: "Week" },
  { id: "month", label: "Month" },
  { id: "all", label: "All" },
];

const COLORS = ["#1E3A8A", "#16A34A", "#F59E0B", "#DC2626", "#0EA5E9", "#8B5CF6", "#EC4899", "#64748B"];

function getRange(id) {
  const today = new Date();
  const ymd = (d) => d.toISOString().slice(0, 10);
  if (id === "today") return { start: ymd(today), end: ymd(today) };
  if (id === "week") {
    const s = new Date(today);
    s.setDate(s.getDate() - 6);
    return { start: ymd(s), end: ymd(today) };
  }
  if (id === "month") {
    const s = new Date(today.getFullYear(), today.getMonth(), 1);
    return { start: ymd(s), end: ymd(today) };
  }
  return { start: "2000-01-01", end: ymd(today) };
}

export default function Finance() {
  const { activeBusiness } = useAuth();
  const [quick, setQuick] = useState("month");
  const [range, setRange] = useState(getRange("month"));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (quick !== "custom") setRange(getRange(quick));
  }, [quick]);

  useEffect(() => {
    if (!activeBusiness) return;
    setLoading(true);
    api.get("/analytics/finance", { params: { business_id: activeBusiness.id, start: range.start, end: range.end } })
      .then((r) => setData(r.data))
      .finally(() => setLoading(false));
  }, [activeBusiness, range]);

  return (
    <div className="space-y-4 animate-fade-up" data-testid="finance-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">P&L</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Finance</h1>
        </div>
      </div>

      <div className="inline-flex bg-muted rounded-lg p-0.5 gap-0.5 w-full">
        {QUICK_RANGES.map((r) => (
          <button
            key={r.id}
            onClick={() => setQuick(r.id)}
            data-testid={`fin-range-${r.id}`}
            className={`flex-1 px-3 py-2 rounded-md text-xs font-bold transition ${quick === r.id ? "bg-card shadow-sm" : "text-muted-foreground"}`}
          >
            {r.label}
          </button>
        ))}
        <button onClick={() => setQuick("custom")} className={`px-3 py-2 rounded-md text-xs font-bold transition ${quick === "custom" ? "bg-card shadow-sm" : "text-muted-foreground"}`} data-testid="fin-range-custom"><CalendarRange className="h-3.5 w-3.5" /></button>
      </div>

      {quick === "custom" && (
        <Card className="p-3 grid grid-cols-2 gap-2">
          <input type="date" value={range.start} onChange={(e) => setRange({ ...range, start: e.target.value })} className="h-11 px-3 rounded-lg border border-input bg-card text-sm" />
          <input type="date" value={range.end} onChange={(e) => setRange({ ...range, end: e.target.value })} className="h-11 px-3 rounded-lg border border-input bg-card text-sm" />
        </Card>
      )}

      {loading || !data ? (
        <div className="space-y-3">{[1,2,3].map(i => <div key={i} className="h-32 rounded-xl bg-muted animate-pulse-soft" />)}</div>
      ) : (
        <>
          <Card className="p-4" data-testid="period-summary">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Net Profit · {range.start} → {range.end}</div>
            <div className={`mt-1 font-heading font-extrabold text-4xl tabular-nums ${data.net_profit >= 0 ? "text-profit" : "text-loss"}`}>{fmtINR(data.net_profit, { showSign: true })}</div>
            <div className="mt-1 text-xs text-muted-foreground tabular-nums">Revenue {fmtINR(data.revenue)} · GST collected {fmtINR(data.gst_collected)}</div>
          </Card>

          {/* COD vs Prepaid */}
          <Card className="p-4" data-testid="cod-vs-prepaid">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">COD vs Prepaid</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { key: "cod", label: "COD", color: "warning" },
                { key: "prepaid", label: "Prepaid", color: "profit" },
              ].map((b) => (
                <div key={b.key} className={`rounded-lg p-3 ${b.color === "warning" ? "bg-warn-soft" : "bg-profit-soft"}`} data-testid={`cmp-${b.key}`}>
                  <div className={`text-xs font-bold ${b.color === "warning" ? "text-warn" : "text-profit"}`}>{b.label}</div>
                  <div className="mt-1 font-heading font-bold text-xl tabular-nums">{fmtINR(data.comparison[b.key].revenue, { compact: true })}</div>
                  <div className="text-[10px] text-muted-foreground tabular-nums mt-0.5">{data.comparison[b.key].orders} orders</div>
                  <div className={`text-[10px] mt-1 font-bold ${data.comparison[b.key].profit >= 0 ? "text-profit" : "text-loss"} tabular-nums`}>
                    {fmtINR(data.comparison[b.key].profit, { showSign: true, compact: true })} · {fmtPct(data.comparison[b.key].margin_pct)}
                  </div>
                </div>
              ))}
            </div>
            {(() => {
              const cod = data.comparison.cod;
              const pre = data.comparison.prepaid;
              if (cod.orders === 0 && pre.orders === 0) return null;
              const winner = cod.profit > pre.profit ? "cod" : "prepaid";
              return (
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 text-primary text-xs font-bold">
                  {winner === "cod" ? "COD" : "Prepaid"} is your more profitable payment mode
                </div>
              );
            })()}
          </Card>

          {/* Expense donut */}
          <Card className="p-4" data-testid="expense-breakdown">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-2">Expense breakdown</div>
            {data.expense_breakdown.length === 0 ? (
              <div className="text-sm text-muted-foreground text-center py-6">No expenses in this period</div>
            ) : (
              <div className="grid grid-cols-2 gap-3 items-center">
                <div className="h-44" style={{ minHeight: 176 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={data.expense_breakdown} dataKey="value" nameKey="name" innerRadius={40} outerRadius={70} paddingAngle={2}>
                        {data.expense_breakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v) => fmtINR(v)} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="space-y-1.5 text-xs">
                  {data.expense_breakdown.map((e, i) => (
                    <div key={e.name} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="flex-1 truncate">{e.name}</span>
                      <span className="font-bold tabular-nums">{fmtINR(e.value, { compact: true })}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
