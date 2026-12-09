// Color schemes and reading formats for the site ("look & feel" switcher).
export const SCHEMES = [
  { key: "civic", name: "Civic Blue & Gold", navy: "#1e3a8a", brand: "#2563eb", brandDark: "#1d4ed8", gold: "#d97706", goldBright: "#f59e0b", card: "#f8fafc" },
  { key: "steel", name: "Motor City Steel & Red", navy: "#111827", brand: "#b91c1c", brandDark: "#991b1b", gold: "#b45309", goldBright: "#f59e0b", card: "#f9fafb" },
  { key: "riverfront", name: "Riverfront Teal", navy: "#134e4a", brand: "#0f766e", brandDark: "#115e59", gold: "#a16207", goldBright: "#eab308", card: "#f0fdfa" },
  { key: "forest", name: "Forest & Brass", navy: "#14532d", brand: "#15803d", brandDark: "#166534", gold: "#b45309", goldBright: "#d97706", card: "#f7faf7" },
  { key: "royal", name: "Royal Purple & Gold", navy: "#3b0764", brand: "#7c3aed", brandDark: "#6d28d9", gold: "#a16207", goldBright: "#facc15", card: "#faf5ff" },
  { key: "midnight", name: "Midnight & Copper", navy: "#0f172a", brand: "#0284c7", brandDark: "#0369a1", gold: "#c2410c", goldBright: "#f97316", card: "#f8fafc" },
  { key: "redwing", name: "Detroit Red & Gold", navy: "#7f1d1d", brand: "#dc2626", brandDark: "#b91c1c", gold: "#a16207", goldBright: "#eab308", card: "#fef2f2" },
  { key: "slate", name: "Slate Minimal & Teal", navy: "#1e293b", brand: "#475569", brandDark: "#334155", gold: "#0f766e", goldBright: "#14b8a6", card: "#f8fafc" },
  { key: "sunrise", name: "Sunrise Orange & Navy", navy: "#7c2d12", brand: "#ea580c", brandDark: "#c2410c", gold: "#b45309", goldBright: "#fbbf24", card: "#fff7ed" },
  { key: "indigo", name: "Indigo & Lime", navy: "#312e81", brand: "#4f46e5", brandDark: "#4338ca", gold: "#4d7c0f", goldBright: "#84cc16", card: "#eef2ff" },
] as const;

export const FORMATS = [
  { key: "comfortable", name: "Comfortable" },
  { key: "compact", name: "Compact (more on one screen)" },
  { key: "large", name: "Large print" },
] as const;

export type SchemeKey = (typeof SCHEMES)[number]["key"];
export type FormatKey = (typeof FORMATS)[number]["key"];
export const isScheme = (k?: string): k is SchemeKey => !!k && SCHEMES.some((s) => s.key === k);
export const isFormat = (k?: string): k is FormatKey => !!k && FORMATS.some((f) => f.key === k);

// CSS for every scheme, injected once in the layout
export const schemeCss = SCHEMES.map(
  (s) => `html[data-scheme="${s.key}"]{--color-navy:${s.navy};--color-brand:${s.brand};--color-brand-dark:${s.brandDark};--color-gold:${s.gold};--color-gold-bright:${s.goldBright};--color-card:${s.card}}`,
).join("");
