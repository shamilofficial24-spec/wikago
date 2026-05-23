import React from "react";
import { NavLink, useLocation } from "react-router-dom";
import { Home, ListChecks, Plus, BarChart3, Settings as SettingsIcon } from "lucide-react";

const tabs = [
  { to: "/", icon: Home, label: "Home", testid: "nav-home", end: true },
  { to: "/entries", icon: ListChecks, label: "Entries", testid: "nav-entries" },
  { to: "/add", icon: Plus, label: "Add", testid: "nav-add", primary: true },
  { to: "/analytics", icon: BarChart3, label: "Analytics", testid: "nav-analytics" },
  { to: "/settings", icon: SettingsIcon, label: "More", testid: "nav-settings" },
];

export default function BottomNav() {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 z-50 glass border-t border-border md:hidden"
      data-testid="bottom-nav"
    >
      <div className="max-w-screen-md mx-auto grid grid-cols-5 px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            data-testid={t.testid}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-1.5 rounded-lg transition active:scale-95 ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={`flex items-center justify-center ${
                    t.primary
                      ? "h-11 w-11 rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30 -mt-4"
                      : ""
                  }`}
                >
                  <t.icon
                    strokeWidth={isActive && !t.primary ? 2.4 : 1.8}
                    className={t.primary ? "h-5 w-5" : "h-[22px] w-[22px]"}
                  />
                </div>
                <span className={`text-[10px] font-semibold tracking-wide ${t.primary ? "mt-1" : ""}`}>{t.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
