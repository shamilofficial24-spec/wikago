import React, { useState } from "react";
import { Share2, MessageCircle, Copy, X, Check } from "lucide-react";
import { fmtINR, fmtPct } from "@/lib/format";

export default function ShareSummary({ data, businessName }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const buildMessage = () => {
    if (!data) return "";
    const k = data.kpi;
    const lines = [
      `📊 *${businessName} — WIKAGO Summary*`,
      `📅 ${data.start} → ${data.end}`,
      ``,
      `💰 Revenue: ${fmtINR(k.revenue)}`,
      `📤 Total Costs: ${fmtINR(k.total_cost)}`,
      `${k.net_profit >= 0 ? "✅" : "⚠️"} Net Profit: ${fmtINR(k.net_profit, { showSign: true })}`,
      `📈 Margin: ${fmtPct(k.margin_pct)}`,
      `📦 Orders: ${k.orders_count} · Units: ${k.units_sold}`,
      ``,
    ];
    if (data.remittances?.pending > 0) {
      lines.push(`💵 COD Pending: ${fmtINR(data.remittances.pending)}`);
    }
    if (data.channels?.length) {
      lines.push(`🏆 Top channel: ${data.channels[0].channel} — ${fmtINR(data.channels[0].revenue)}`);
    }
    lines.push("", "_Sent via WIKAGO 🇮🇳_");
    return lines.join("\n");
  };

  const shareWhatsApp = () => {
    const msg = encodeURIComponent(buildMessage());
    window.open(`https://wa.me/?text=${msg}`, "_blank");
  };

  const copyToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(buildMessage());
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert("Could not copy");
    }
  };

  const nativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${businessName} — P&L Summary`,
          text: buildMessage(),
        });
      } catch {}
    } else {
      copyToClipboard();
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        data-testid="share-button"
        aria-label="Share summary"
        className="h-9 w-9 rounded-lg border border-border bg-card hover:bg-muted grid place-items-center active:scale-95 transition"
      >
        <Share2 className="h-4 w-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end md:items-center justify-center" data-testid="share-modal">
          <div className="bg-card w-full md:max-w-md rounded-t-2xl md:rounded-2xl p-5 space-y-3 animate-fade-up">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Share</div>
                <div className="font-heading font-bold text-xl">P&L Summary</div>
              </div>
              <button onClick={() => setOpen(false)} className="h-9 w-9 rounded-lg bg-muted grid place-items-center"><X className="h-4 w-4" /></button>
            </div>

            <pre className="text-[11px] font-mono bg-muted rounded-lg p-3 whitespace-pre-wrap max-h-56 overflow-y-auto" data-testid="share-preview">
              {buildMessage()}
            </pre>

            <button
              onClick={shareWhatsApp}
              data-testid="share-whatsapp"
              className="w-full h-12 rounded-lg bg-[#25D366] text-white font-bold inline-flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <MessageCircle className="h-4 w-4" /> Share on WhatsApp
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button onClick={copyToClipboard} data-testid="share-copy" className="h-11 rounded-lg border border-border bg-card font-bold text-sm inline-flex items-center justify-center gap-1.5">
                {copied ? <Check className="h-4 w-4 text-profit" /> : <Copy className="h-4 w-4" />}
                {copied ? "Copied" : "Copy text"}
              </button>
              <button onClick={nativeShare} data-testid="share-native" className="h-11 rounded-lg border border-border bg-card font-bold text-sm inline-flex items-center justify-center gap-1.5">
                <Share2 className="h-4 w-4" /> More…
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
