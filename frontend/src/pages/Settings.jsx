import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { Card } from "@/components/Primitives";
import { Link, useNavigate } from "react-router-dom";
import {
  User, Building2, Receipt, Banknote, Settings as Gear, Database, LogOut, ChevronRight,
  Wallet, Truck, Save, Loader2, Download, Upload, Plus,
} from "lucide-react";

export default function Settings() {
  const { user, activeBusiness, refreshBusinesses, logout, businesses } = useAuth();
  const navigate = useNavigate();
  const [biz, setBiz] = useState(activeBusiness || {});
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState("profile");

  useEffect(() => { setBiz(activeBusiness || {}); }, [activeBusiness]);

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

  const sections = [
    { id: "profile", label: "Profile", icon: User },
    { id: "business", label: "Business", icon: Building2 },
    { id: "gst", label: "GST & Tax", icon: Receipt },
    { id: "bank", label: "Bank & Payment", icon: Banknote },
    { id: "prefs", label: "Preferences", icon: Gear },
    { id: "data", label: "Data & Quick Links", icon: Database },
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
          <div className="grid grid-cols-2 gap-2">
            <Field label="Business type" value={biz.business_type || ""} onChange={(v) => u("business_type", v)} />
            <Field label="Industry" value={biz.industry || ""} onChange={(v) => u("industry", v)} />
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
          <Field label="Default GST %" type="number" value={biz.default_gst_pct || 0} onChange={(v) => u("default_gst_pct", parseFloat(v) || 0)} />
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
          <Field label="Currency symbol" value={biz.currency_symbol || "₹"} onChange={(v) => u("currency_symbol", v)} />
          <Field label="Fixed monthly costs (₹)" type="number" value={biz.fixed_monthly_costs || 0} onChange={(v) => u("fixed_monthly_costs", parseFloat(v) || 0)} />
          <div>
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold mb-1.5">Accent color</div>
            <div className="flex flex-wrap gap-2">
              {["indigo", "violet", "emerald", "rose", "amber", "sky"].map((c) => (
                <button key={c} onClick={() => u("accent_color", c)} className={`h-10 w-10 rounded-lg border-2 ${biz.accent_color === c ? "border-foreground" : "border-transparent"}`} style={{ backgroundColor: { indigo: "#1E3A8A", violet: "#7C3AED", emerald: "#10B981", rose: "#E11D48", amber: "#F59E0B", sky: "#0EA5E9" }[c] }} aria-label={c} data-testid={`accent-${c}`} />
              ))}
            </div>
          </div>
          <SaveBar saving={saving} onSave={save} />
        </Card>
      )}

      {tab === "data" && (
        <div className="space-y-2" data-testid="data-section">
          <LinkRow icon={Database} label="Inventory" to="/inventory" testid="link-inventory" />
          <LinkRow icon={Wallet} label="Remittances (COD)" to="/remittances" testid="link-remittances" />
          <LinkRow icon={Truck} label="Purchases" to="/purchases" testid="link-purchases" />
          <LinkRow icon={Database} label="Finance / P&L" to="/finance" testid="link-finance" />
          <Card className="p-4 space-y-2">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Export & Backup</div>
            <a href={`${api.defaults.baseURL}/export/orders.csv?business_id=${activeBusiness?.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 py-2 text-sm font-bold text-primary"><Download className="h-4 w-4" /> Download orders.csv</a>
            <a href={`${api.defaults.baseURL}/export/backup.json?business_id=${activeBusiness?.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-2 py-2 text-sm font-bold text-primary"><Download className="h-4 w-4" /> Download JSON backup</a>
          </Card>
          <Link to="/onboarding" data-testid="add-business-row" className="flex items-center justify-between bg-card border border-border rounded-xl p-4">
            <span className="inline-flex items-center gap-2 font-bold text-sm"><Plus className="h-4 w-4" /> Add another business</span>
            <ChevronRight className="h-4 w-4 text-muted-foreground" />
          </Link>
          <button onClick={() => { logout(); navigate("/login"); }} data-testid="signout-bottom" className="w-full bg-card border border-border rounded-xl p-4 flex items-center justify-between text-loss font-bold text-sm">
            <span className="inline-flex items-center gap-2"><LogOut className="h-4 w-4" /> Sign out</span>
            <ChevronRight className="h-4 w-4 opacity-60" />
          </button>
        </div>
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
