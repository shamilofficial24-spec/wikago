import React from "react";
import { CHANNEL_COLOR, channelInitials } from "@/lib/format";

export function ChannelBadge({ channel, size = "sm" }) {
  const color = CHANNEL_COLOR[channel] || "#64748B";
  const sz = size === "lg" ? "h-9 w-9 text-xs" : size === "md" ? "h-8 w-8 text-[11px]" : "h-7 w-7 text-[10px]";
  return (
    <div className={`${sz} rounded-md grid place-items-center font-heading font-bold text-white`} style={{ backgroundColor: color }} data-testid={`channel-badge-${channel}`}>
      {channelInitials(channel)}
    </div>
  );
}

export function StatusPill({ status, type = "default" }) {
  const map = {
    profit: "bg-profit-soft text-profit",
    loss: "bg-loss-soft text-loss",
    warning: "bg-warn-soft text-warn",
    neutral: "bg-muted text-muted-foreground",
    primary: "bg-primary/10 text-primary",
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider font-bold ${map[type] || map.neutral}`} data-testid={`status-pill-${status}`}>
      {status}
    </span>
  );
}

export function Card({ children, className = "", ...props }) {
  return (
    <div className={`bg-card border border-border rounded-xl shadow-sm ${className}`} {...props}>
      {children}
    </div>
  );
}

export function StatCard({ label, value, sub, tone = "neutral", testid }) {
  const toneClass = tone === "profit" ? "text-profit" : tone === "loss" ? "text-loss" : "text-foreground";
  return (
    <Card className="p-4" data-testid={testid}>
      <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">{label}</div>
      <div className={`mt-2 font-heading font-extrabold text-2xl tabular-nums ${toneClass}`}>{value}</div>
      {sub ? <div className="mt-1 text-xs text-muted-foreground tabular-nums">{sub}</div> : null}
    </Card>
  );
}

export function EmptyState({ icon: Icon, title, description, action, testid }) {
  return (
    <div className="bg-card border border-dashed border-border rounded-2xl p-8 text-center bg-grid" data-testid={testid}>
      {Icon ? (
        <div className="mx-auto h-12 w-12 rounded-2xl bg-muted grid place-items-center mb-3">
          <Icon className="h-6 w-6 text-muted-foreground" strokeWidth={1.5} />
        </div>
      ) : null}
      <div className="font-heading font-bold text-lg">{title}</div>
      {description ? <div className="text-sm text-muted-foreground mt-1 max-w-sm mx-auto">{description}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
