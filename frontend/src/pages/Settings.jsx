import React, { useEffect, useState, useRef } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { Card } from "@/components/Primitives";
import { Link, useNavigate } from "react-router-dom";
import {
  User, Building2, Receipt, Banknote, Settings as Gear, Database, LogOut, ChevronRight,
  Wallet, Truck, Save, Loader2, Download, Upload, Plus, Moon, Sun, Info, AlertTriangle, Trash2, RotateCcw,
} from "lucide-react";

const CURRENCIES = [
  { sym: "₹", label: "Indian Rupee" },
  { sym: "$", label: "US Dollar" },
  { sym: "€", label: "Euro" },
  { sym: "£", label: "British Pound" },
  { sym: "د.إ", label: "UAE Dirham" },
];

const INDUSTRIES = ["Home Lighting", "Electronics", "Fashion", "Home Improvement", "Beauty & Health", "Food & Beverage", "Furniture", "Other"];
const BUSINESS_TYPES = ["E-Commerce", "Retail / Walk-in", "Wholesale", "Manufacturing", "Services", "Other"];
const GST_PRESETS = [0, 5, 12, 18, 28];

export default function Settings() {
  const { user, activeBusiness, refreshBusinesses, logout, businesses } = useAuth();
  const navigate = useNavigate();
  const [biz, setBiz] = useState(activeBusiness || {});
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("profile");
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem("wikago_theme") === "dark");
  const fileRef = useRef(null);

  useEffect(() => { setBiz(activeBusiness || {}); }, [activeBusiness]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("wikago_theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("wikago_theme", "light");
    }
  }, [darkMode]);

  const u = (k, v) => setBiz((b) => ({ ...b, [k]: v }));

  const save = async () => {
    if (!activeBusiness) return;
    setSaving(true);
    try {
      await api.patch(`/businesses/${activeBusiness.id}`, biz);
      await refreshBusinesses();
      alert("Saved");
    } finally {
      setSaving(false);
    }
  };

  const importBackup = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm("This will REPLACE all current data for this business. Continue?")) return;
    try {
      const text = await file.text();
      const json = JSON.parse(text);
      const res = await api.post("/admin/import-backup", json, { params: { business_id: activeBusiness.id } });
      alert(`Restored: ${JSON.stringify(res.data.imported)}`);
    } catch (err) {
      alert("Could not restore: " + (err.response?.data?.detail || err.message));
    }
  };

  const clearOrders = async () => {
    if (!window.confirm("Delete all orders, remittances and misc entries? Inventory is preserved.")) return;
    await api.post("/admin/clear-orders", {}, { params: { business_id: activeBusiness.id } });
    alert("Orders cleared");
  };

  const resetAll = async () => {
    if (!window.confirm("⚠️ DELETE EVERYTHING (orders, inventory, purchases, remittances, templates) for this business? This cannot be undone.")) return;
    if (!window.confirm("Are you absolutely sure?")) return;
    await api.post("/admin/reset-all", {}, { params: { business_id: activeBusiness.id } });
    alert("Everything reset");
  };

  const sections = [
    { id: "profile", label: "Profile", icon: User },
    { id: "business", label: "Business", icon: Building2 },
    { id: "gst", label: "GST & Tax", icon: Receipt },
    { id: "bank", label: "Bank", icon: Banknote },
    { id: "prefs", label: "Preferences", icon: Gear },
    { id: "data", label: "Data", icon: Database },
    { id: "about", label: "About", icon: Info },
  ];

  return (
    <div className="space-y-4 animate-fade-up" data-testid="settings-page">
      <div>
        <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Account</div>
        <h1 className="font-heading font-extrabold text-2xl tracking-tight">Settings</h1>
      </div>

      <Card className="p-4 flex items-center gap-3" data-testid="profile-card">
        <div className="h-12 w-12 rounded-full bg-primary text-primary-foreground font-heading font-bold grid place-items-center text-lg">{(user?.full_name || user?.email || "?").slice(0, 1).toUpperCase()}</div>
        <div className="flex-1 min-w-0">
          <div className="font-bold text-base truncate">{user?.full_name || "User"}</div>
          <div className="text-xs text-muted-foreground truncate">{user?.email}</div>
        </div>
        <div className="text-right">
          <div className="text-[10px] uppercase font-bold text-muted-foreground">Business</div>
          <div className="text-sm font-bold">{activeBusiness?.name}</div>
        </div>
      </Card>

      <div className="flex gap-1 bg-muted rounded-lg p-0.5 overflow-x-auto no-scrollbar">
        {sections.map((s) => (
          <button key={s.id} onClick={() => setTab(s.id)} data-testid={`settings-tab-${s.id}`} className={`px-3 py-2 rounded-md text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 ${tab === s.id ? "bg-card shadow-sm" : "text-muted-foreground"}`}>
            <s.icon className="h-3.5 w-3.5" /> {s.label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <Card className="p-4 space-y-3" data-testid="profile-section">
          <Field label="Email" value={user?.email || ""} disabled />
          <Field label="Full name" value={user?.full_name || ""} disabled />
        </Card>
      )}

      {tab === "business" && (
        <Card className="p-4 space-y-3" data-testid="business-section">
          <Field label="Business name" value={biz.name || ""} onChange={(v) => u("name", v)} />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Business Type</div>
            <select value={biz.business_type || ""} onChange={(e) => u("business_type", e.target.value)} className="mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm">
              <option value="">Select…</option>
              {BUSINESS_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Industry</div>
            <select value={biz.industry || ""} onChange={(e) => u("industry", e.target.value)} className="mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm">
              <option value="">Select…</option>
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="City" value={biz.city || ""} onChange={(v) => u("city", v)} />
            <Field label="State" value={biz.state || ""} onChange={(v) => u("state", v)} />
          </div>
          <Field label="Address" value={biz.address || ""} onChange={(v) => u("address", v)} />
          <Field label="Website" value={biz.website || ""} onChange={(v) => u("website", v)} />
          <SaveBar saving={saving} onSave={save} />
        </Card>
      )}

      {tab === "gst" && (
        <Card className="p-4 space-y-3" data-testid="gst-section-settings">
          <Field label="GSTIN" value={biz.gstin || ""} onChange={(v) => u("gstin", v.toUpperCase())} />
          <Field label="PAN number" value={biz.pan || ""} onChange={(v) => u("pan", v.toUpperCase())} />
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Default GST %</div>
            <div className="mt-1 grid grid-cols-5 gap-1.5">
              {GST_PRESETS.map((p) => (
                <button key={p} onClick={() => u("default_gst_pct", p)} data-testid={`gst-preset-${p}`} className={`h-11 rounded-lg border text-xs font-bold ${biz.default_gst_pct == p ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card"}`}>
                  {p === 0 ? "None" : `${p}%`}
                </button>
              ))}
            </div>
          </div>
          <SaveBar saving={saving} onSave={save} />
        </Card>
      )}

      {tab === "bank" && (
        <Card className="p-4 space-y-3" data-testid="bank-section">
          <Field label="Bank name" value={biz.bank_name || ""} onChange={(v) => u("bank_name", v)} />
          <Field label="Account number" value={biz.account_number || ""} onChange={(v) => u("account_number", v)} />
          <Field label="IFSC" value={biz.ifsc || ""} onChange={(v) => u("ifsc", v.toUpperCase())} />
          <Field label="UPI ID" value={biz.upi_id || ""} onChange={(v) => u("upi_id", v)} />
          <SaveBar saving={saving} onSave={save} />
        </Card>
      )}

      {tab === "prefs" && (
        <Card className="p-4 space-y-3" data-testid="prefs-section">
          {/* Dark mode toggle */}
          <div className="flex items-center justify-between py-2">
            <div>
              <div className="font-bold text-sm">Dark Mode</div>
              <div className="text-xs text-muted-foreground">Switch between light and dark theme</div>
            </div>
            <button onClick={() => setDarkMode((v) => !v)} data-testid="dark-mode-toggle" className={`relative h-7 w-12 rounded-full transition ${darkMode ? "bg-primary" : "bg-muted"}`}>
              <div className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-md flex items-center justify-center transition ${darkMode ? "left-5" : "left-0.5"}`}>
                {darkMode ? <Moon className="h-3 w-3 text-primary" /> : <Sun className="h-3 w-3 text-warning" />}
              </div>
            </button>
          </div>

          <div className="border-t border-border pt-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-2">Default Currency</div>
            <div className="grid grid-cols-5 gap-1.5">
              {CURRENCIES.map((c) => (
                <button key={c.sym} onClick={() => u("currency_symbol", c.sym)} data-testid={`currency-${c.sym}`} title={c.label} className={`h-11 rounded-lg border text-sm font-bold ${biz.currency_symbol === c.sym ? "bg-primary text-primary-foreground border-primary" : "border-border bg-card"}`}>
                  {c.sym}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold mb-1.5">Accent Color</div>
            <div className="flex flex-wrap gap-2">
              {["indigo", "violet", "emerald", "rose", "amber", "sky"].map((c) => (
                <button key={c} onClick={() => u("accent_color", c)} className={`h-10 w-10 rounded-lg border-2 ${biz.accent_color === c ? "border-foreground" : "border-transparent"}`} style={{ backgroundColor: { indigo: "#1E3A8A", violet: "#7C3AED", emerald: "#10B981", rose: "#E11D48", amber: "#F59E0B", sky: "#0EA5E9" }[c] }} aria-label={c} data-testid={`accent-${c}`} />
              ))}
            </div>
          </div>

          <div className="border-t border-border pt-3">
            <Field label="Fixed monthly costs (₹) — for break-even" type="number" value={biz.fixed_monthly_costs || 0} onChange={(v) => u("fixed_monthly_costs", parseFloat(v) || 0)} />
          </div>

          <SaveBar saving={saving} onSave={save} />
        </Card>
      )}

      {tab === "data" && (
        <div className="space-y-2" data-testid="data-section">
          <LinkRow icon={Database} label="Inventory" to="/inventory" testid="link-inventory" />
          <LinkRow icon={Wallet} label="Remittances (COD)" to="/remittances" testid="link-remittances" />
          <LinkRow icon={Truck} label="Purchases" to="/purchases" testid="link-purchases" />
          <LinkRow icon={Receipt} label="Income & Expense" to="/misc" testid="link-misc" />
          <LinkRow icon={Database} label="Finance / P&L" to="/finance" testid="link-finance" />

          <Card className="p-4 space-y-2">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Export & Backup</div>
            <a href={`${api.defaults.baseURL}/export/orders.csv?business_id=${activeBusiness?.id}`} target="_blank" rel="noreferrer" data-testid="export-csv" className="flex items-center gap-2 py-2 text-sm font-bold text-primary"><Download className="h-4 w-4" /> Download orders.csv</a>
            <a href={`${api.defaults.baseURL}/export/backup.json?business_id=${activeBusiness?.id}`} target="_blank" rel="noreferrer" data-testid="export-json" className="flex items-center gap-2 py-2 text-sm font-bold text-primary"><Download className="h-4 w-4" /> Download JSON backup</a>
            <button onClick={() => fileRef.current?.click()} data-testid="restore-backup" className="flex items-center gap-2 py-2 text-sm font-bold text-primary">
              <Upload className="h-4 w-4" /> Restore JSON backup
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" onChange={importBackup} className="hidden" />
          </Card>

          <Link to="/onboarding" data-testid="add-business-row" className="flex items-center justify-between bg-card border border-border rounded-xl p-4">
            <span className="inline-flex items-center gap-2 font-bold text-sm"><Plus className="h-4 w-4" /> Add another business</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>

          {/* Danger zone */}
          <Card className="p-4 border-loss/30">
            <div className="text-[10px] uppercase tracking-widest text-loss font-bold mb-2 inline-flex items-center gap-1"><AlertTriangle className="h-3 w-3" /> Danger Zone</div>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div>
                  <div className="font-bold text-sm">Clear All Orders</div>
                  <div className="text-[11px] text-muted-foreground">Delete orders, remittances & misc. Inventory kept.</div>
                </div>
                <button onClick={clearOrders} data-testid="clear-orders-btn" className="h-9 px-3 rounded-lg bg-loss-soft text-loss font-bold text-xs inline-flex items-center gap-1"><Trash2 className="h-3 w-3" /> Clear</button>
              </div>
              <div className="flex items-center justify-between p-3 rounded-lg border border-loss/30 bg-loss-soft/50">
                <div>
                  <div className="font-bold text-sm text-loss">Reset Everything</div>
                  <div className="text-[11px] text-loss/80">Wipe all data including inventory & purchases.</div>
                </div>
                <button onClick={resetAll} data-testid="reset-all-btn" className="h-9 px-3 rounded-lg bg-loss text-white font-bold text-xs inline-flex items-center gap-1"><RotateCcw className="h-3 w-3" /> Reset All</button>
              </div>
            </div>
          </Card>

          <button onClick={() => { logout(); navigate("/login"); }} data-testid="signout-bottom" className="w-full bg-card border border-border rounded-xl p-4 flex items-center justify-between text-loss font-bold text-sm">
            <span className="inline-flex items-center gap-2"><LogOut className="h-4 w-4" /> Sign out</span>
            <ChevronRight className="h-4 w-4 opacity-60" />
          </button>
        </div>
      )}

      {tab === "about" && (
        <Card className="p-4 space-y-3" data-testid="about-section">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">App Version</div>
            <div className="font-bold text-sm mt-0.5">WIKAGO v1.0 · Built with ❤️ for Indian sellers</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Data Storage</div>
            <div className="font-bold text-sm mt-0.5">Supabase Cloud · Syncs across devices</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">Businesses on this account</div>
            <div className="font-bold text-sm mt-0.5 tabular-nums">{businesses.length}</div>
          </div>
        </Card>
      )}
    </div>
  );
}

function Field({ label, value, onChange, type = "text", disabled = false }) {
  return (
    <label className="block">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-bold">{label}</span>
      <input
        type={type}
        value={value ?? ""}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.value)}
        className={`mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium ${disabled ? "opacity-60" : ""}`}
      />
    </label>
  );
}

function SaveBar({ saving, onSave }) {
  return (
    <button onClick={onSave} disabled={saving} data-testid="settings-save-btn" className="w-full h-12 rounded-lg bg-primary text-primary-foreground font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60">
      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
    </button>
  );
}

function LinkRow({ icon: Icon, label, to, testid }) {
  return (
    <Link to={to} data-testid={testid} className="flex items-center justify-between bg-card border border-border rounded-xl p-4 active:scale-[0.99] transition">
      <span className="inline-flex items-center gap-3 font-bold text-sm"><Icon className="h-4 w-4 text-primary" /> {label}</span>
      <ChevronRight className="h-4 w-4 text-muted-foreground" />
    </Link>
  );
}
