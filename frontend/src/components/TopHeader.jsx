import React, { useState } from "react";
import { useAuth } from "@/lib/auth";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { ChevronDown, LogOut, Plus, Briefcase, ArrowLeft, Home } from "lucide-react";

export default function TopHeader() {
  const { user, activeBusiness, businesses, setActive, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const initials = (user?.full_name || user?.email || "?").slice(0, 1).toUpperCase();
  const isHome = location.pathname === "/";

  return (
    <header
      className="sticky top-0 z-40 glass border-b border-border"
      data-testid="top-header"
    >
      <div className="max-w-screen-md mx-auto px-4 h-14 flex items-center justify-between gap-2">
        {!isHome && (
          <button
            type="button"
            onClick={() => navigate("/")}
            data-testid="back-to-home"
            aria-label="Back to dashboard"
            className="h-9 w-9 rounded-lg border border-border bg-card hover:bg-muted grid place-items-center active:scale-95 transition shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          data-testid="business-switcher"
          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-muted active:scale-95 transition"
        >
          <div className="h-7 w-7 rounded-md bg-primary text-primary-foreground grid place-items-center font-heading font-bold text-xs shrink-0">
            {(activeBusiness?.name || "BD").slice(0, 2).toUpperCase()}
          </div>
          <div className="text-left min-w-0">
            <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold leading-none">Business</div>
            <div className="font-heading font-bold text-sm leading-tight truncate">
              {activeBusiness?.name || "Select business"}
            </div>
          </div>
          <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => navigate("/settings")}
          data-testid="profile-button"
          className="h-9 w-9 rounded-full bg-secondary text-secondary-foreground font-heading font-bold grid place-items-center active:scale-95 transition shrink-0"
        >
          {initials}
        </button>
      </div>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute left-4 top-14 z-50 w-72 bg-card border border-border rounded-xl shadow-xl overflow-hidden" data-testid="business-dropdown">
            <div className="px-3 py-2 text-[10px] uppercase tracking-widest text-muted-foreground font-bold">My Businesses</div>
            <div className="max-h-72 overflow-y-auto">
              {businesses.map((b) => (
                <button
                  key={b.id}
                  data-testid={`business-item-${b.id}`}
                  onClick={() => {
                    setActive(b);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-muted text-left transition ${
                    b.id === activeBusiness?.id ? "bg-muted" : ""
                  }`}
                >
                  <div className="h-8 w-8 rounded-md bg-secondary text-secondary-foreground grid place-items-center font-heading font-bold text-xs">
                    {b.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div className="font-semibold text-sm">{b.name}</div>
                    <div className="text-xs text-muted-foreground">{b.business_type || "Business"}</div>
                  </div>
                </button>
              ))}
            </div>
            <Link
              to="/onboarding"
              onClick={() => setOpen(false)}
              data-testid="add-business-link"
              className="flex items-center gap-2 px-3 py-2.5 border-t border-border hover:bg-muted text-primary font-semibold text-sm"
            >
              <Plus className="h-4 w-4" /> Add another business
            </Link>
            <button
              onClick={() => {
                logout();
                navigate("/login");
              }}
              data-testid="logout-button"
              className="w-full flex items-center gap-2 px-3 py-2.5 border-t border-border hover:bg-muted text-loss font-semibold text-sm"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </>
      )}
    </header>
  );
}
