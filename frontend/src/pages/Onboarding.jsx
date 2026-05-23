import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import api from "@/lib/api";
import { Briefcase, Loader2, ArrowRight, Sparkles } from "lucide-react";

const BUSINESS_TYPES = ["D2C Brand", "Marketplace Seller", "Retail Shop", "Distributor", "Service", "Other"];
const STATES = ["Andhra Pradesh", "Delhi", "Gujarat", "Karnataka", "Maharashtra", "Tamil Nadu", "Telangana", "Uttar Pradesh", "West Bengal", "Other"];

export default function Onboarding() {
  const { refreshBusinesses, setActive, user } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [type, setType] = useState("D2C Brand");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [gstin, setGstin] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const r = await api.post("/businesses", {
        name,
        business_type: type,
        city,
        state,
        gstin,
      });
      await refreshBusinesses();
      setActive(r.data);
      navigate("/");
    } catch (err) {
      alert(err.response?.data?.detail || "Could not create business");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <div className="max-w-md w-full mx-auto px-4 py-10">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-[10px] uppercase tracking-[0.25em] font-bold">
            <Sparkles className="h-3 w-3" /> Welcome {user?.full_name?.split(" ")[0] || ""}
          </div>
          <h1 className="font-heading font-extrabold text-3xl tracking-tighter mt-3">Let's set up your business</h1>
          <p className="text-sm text-muted-foreground mt-1">You can add more businesses later from settings.</p>
        </div>

        <form onSubmit={submit} className="bg-card border border-border rounded-2xl p-5 space-y-3 shadow-sm" data-testid="onboarding-form">
          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Business Name *</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. KrishnaKart Trading Co."
              data-testid="onboarding-name-input"
              className="mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Business Type</label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {BUSINESS_TYPES.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setType(t)}
                  data-testid={`btype-${t}`}
                  className={`h-10 rounded-lg border text-xs font-semibold transition active:scale-95 ${
                    type === t ? "border-primary bg-primary/5 text-primary" : "border-border text-muted-foreground"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Mumbai"
                data-testid="onboarding-city-input"
                className="mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium"
              />
            </div>
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">State</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                data-testid="onboarding-state-input"
                className="mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium"
              >
                <option value="">Select</option>
                {STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">GSTIN (optional)</label>
            <input
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="29ABCDE1234F1Z5"
              maxLength={15}
              data-testid="onboarding-gstin-input"
              className="mt-1 w-full h-12 px-3 rounded-lg border border-input bg-card text-sm font-medium uppercase tabular-nums"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !name}
            data-testid="onboarding-submit"
            className="w-full h-12 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground font-bold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60 transition"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
            Create business & continue
          </button>
        </form>
      </div>
    </div>
  );
}
