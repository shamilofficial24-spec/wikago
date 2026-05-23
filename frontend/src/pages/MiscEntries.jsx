import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { fmtINR, fmtDate } from "@/lib/format";
import { Card, EmptyState } from "@/components/Primitives";
import { Plus, ArrowUpRight, ArrowDownRight, X, Save, Loader2, Trash2, Receipt } from "lucide-react";

const EXPENSE_CATS = ["Marketing & Ads", "Salaries", "Rent & Utilities", "Software & Tools", "Packaging", "Other"];
const INCOME_CATS = ["Sales Revenue", "Refund Received", "Investment", "Other"];

export default function MiscEntries() {
  const { activeBusiness } = useAuth();
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [tab, setTab] = useState("all");

  const load = async () => {
    if (!activeBusiness) return;
    setLoading(true);
    const r = await api.get("/misc", { params: { business_id: activeBusiness.id } });
    setList(r.data);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-line */ }, [activeBusiness]);

  const filtered = list.filter((e) => tab === "all" ? true : e.type === tab);
  const totalIncome = list.filter((e) => e.type === "income").reduce((s, e) => s + Number(e.amount), 0);
  const totalExpense = list.filter((e) => e.type === "expense").reduce((s, e) => s + Number(e.amount), 0);

  const remove = async (e) => {
    if (!window.confirm("Delete this entry?")) return;
    await api.delete(`/misc/${e.id}`, { params: { business_id: activeBusiness.id } });
    load();
  };

  return (
    <div className="space-y-4 animate-fade-up" data-testid="misc-page">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Other</div>
          <h1 className="font-heading font-extrabold text-2xl tracking-tight">Income & Expense</h1>
        </div>
        <button onClick={() => setAdding(true)} data-testid="add-misc-btn" className="h-9 px-3 rounded-lg bg-primary text-primary-foreground font-bold text-sm inline-flex items-center gap-1.5">
          <Plus className="h-4 w-4" /> Add
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <ArrowUpRight className="h-4 w-4 text-profit" />
            <div className="text-[10px] uppercase tracking-widest text-profit font-bold">Income</div>
          </div>
          <div className="mt-2 font-heading font-extrabold text-2xl tabular-nums text-profit">{fmtINR(totalIncome, { compact: true })}</div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <ArrowDownRight className="h-4 w-4 text-loss" />
            <div className="text-[10px] uppercase tracking-widest text-loss font-bold">Expense</div>
          </div>
          <div className="mt-2 font-heading font-extrabold text-2xl tabular-nums text-loss">{fmtINR(totalExpense, { compact: true })}</div>
        </Card>
      </div>

      <div className="flex gap-1 bg-muted rounded-lg p-0.5">
        {[["all", "All"], ["income", "Income"], ["expense", "Expense"]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 px-3 py-2 rounded-md text-xs font-bold transition ${tab === k ? "bg-card shadow-sm" : "text-muted-foreground"}`} data-testid={`misc-tab-${k}`}>{l}</button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2">{[1,2].map(i => <div key={i} className="h-16 rounded-xl bg-muted animate-pulse-soft" />)}</div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Receipt} title="No entries" description="Track other income and expenses like salaries, rent, marketing." action={
          <button onClick={() => setAdding(true)} className="px-4 h-10 rounded-lg bg-primary text-primary-foreground font-bold text-sm">Add Entry</button>
        } />
      ) : (
        <div className="space-y-2" data-testid="misc-list">
          {filtered.map((e) => {
            const isIn = e.type === "income";
            return (
              <Card key={e.id} className="p-3 flex items-center gap-3" data-testid={`misc-row-${e.id}`}>
                <div className={`h-10 w-10 rounded-lg ${isIn ? "bg-profit-soft text-profit" : "bg-loss-soft text-loss"} grid place-items-center`}>
                  {isIn ? <ArrowUpRight className="h-5 w-5" /> : <ArrowDownRight className="h-5 w-5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-sm truncate">{e.name}</div>
                  <div className="text-[11px] text-muted-foreground">{e.category} · {fmtDate(e.entry_date)}</div>
                </div>
                <div className="text-right">
                  <div className={`font-heading font-bold tabular-nums ${isIn ? "text-profit" : "text-loss"}`}>{isIn ? "+" : "-"}{fmtINR(e.amount)}</div>
                  <button onClick={() => remove(e)} className="text-[10px] text-muted-foreground hover:text-loss"><Trash2 className="h-3 w-3 inline" /></button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {adding && <AddMiscModal onClose={(saved) => { setAdding(false); if (saved) load(); }} businessId={activeBusiness?.id} />}
    </div>
  );
}

function AddMiscModal({ onClose, businessId }) {
  const [type, setType] = useState("expense");
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("Other");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const cats = type === "income" ? INCOME_CATS : EXPENSE_CATS;

  const save = async () => {
    if (!name || !amount) return alert("Description and amount required");
    setSaving(true);
    try {
      await api.post("/misc", { name, type, category, amount: parseFloat(amount), notes }, { params: { business_id: businessId } });
      onClose(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="misc-modal">
      <div className="bg-card w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="font-heading font-bold text-xl">Add Entry</div>
          <button onClick={() => onClose(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button onClick={() => { setType("income"); setCategory(INCOME_CATS[0]); }} className={`h-11 rounded-lg font-bold text-sm border ${type === "income" ? "bg-profit-soft border-profit text-profit" : "bg-card border-border text-muted-foreground"}`} data-testid="misc-type-income">
            <ArrowUpRight className="h-4 w-4 inline mr-1" /> Income
          </button>
          <button onClick={() => { setType("expense"); setCategory(EXPENSE_CATS[0]); }} className={`h-11 rounded-lg font-bold text-sm border ${type === "expense" ? "bg-loss-soft border-loss text-loss" : "bg-card border-border text-muted-foreground"}`} data-testid="misc-type-expense">
            <ArrowDownRight className="h-4 w-4 inline mr-1" /> Expense
          </button>
        </div>

        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Description" data-testid="misc-name" className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm" />
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount ₹" data-testid="misc-amount" className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm tabular-nums font-bold" />

        <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium">
          {cats.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>

        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes (optional)" rows={2} className="w-full px-3 py-2 rounded-lg border border-input bg-card text-sm" />

        <button onClick={save} disabled={saving} data-testid="save-misc-btn" className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
        </button>
      </div>
    </div>
  );
}
