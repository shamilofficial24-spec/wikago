// Formatters and helpers
export const fmtINR = (n, opts = {}) => {
  const num = Number(n || 0);
  const { showSign = false, compact = false } = opts;
  const sign = num > 0 && showSign ? "+" : num < 0 ? "-" : "";
  const abs = Math.abs(num);
  if (compact && abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)}L`;
  }
  if (compact && abs >= 1000) {
    return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  }
  return `${sign}₹${abs.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
};

export const fmtPct = (n) => `${Number(n || 0).toFixed(1)}%`;

export const fmtDate = (s) => {
  if (!s) return "";
  const d = new Date(s);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};

export const fmtShortDate = (s) => {
  if (!s) return "";
  const d = new Date(s);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
};

export const CHANNELS = [
  { id: "Amazon", color: "#FF9900" },
  { id: "Meesho", color: "#DF336E" },
  { id: "Flipkart", color: "#2874F0" },
  { id: "WhatsApp", color: "#25D366" },
  { id: "Instagram", color: "#E1306C" },
  { id: "Website", color: "#1E3A8A" },
  { id: "Walk-in", color: "#64748B" },
  { id: "Shiprocket", color: "#1A1A1A" },
  { id: "Other", color: "#64748B" },
];

export const AGGREGATORS = ["Shiprocket", "Delhivery", "Nimbus Post", "Amazon Shipping", "Self"];
export const COURIERS = ["Delhivery", "BlueDart", "DTDC", "XpressBees", "Ecom Express", "Ekart", "India Post", "Other"];

export const CHANNEL_COLOR = Object.fromEntries(CHANNELS.map((c) => [c.id, c.color]));

export const channelInitials = (ch) => {
  const map = { Amazon: "AM", Meesho: "ME", Flipkart: "FK", WhatsApp: "WA", Instagram: "IG", Website: "WB", "Walk-in": "WI", Shiprocket: "SR", Other: "OT" };
  return map[ch] || ch.slice(0, 2).toUpperCase();
};

export const cn = (...classes) => classes.filter(Boolean).join(" ");
