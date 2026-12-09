# Big Pivot / Sedart Trades Marketplace

Detroit's pre-vetted municipal & commercial contractor marketplace — City of Detroit, Detroit Housing Commission,
UPrep, Continental Management and commercial buyers, matched only with contractors who pass the **"No Jack Legs"** gate.

## ▶ Open the live demo (zero install)

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/stallingsderrick-maker/bigpivot?ref=claude/bigpivot-mvp&quickstart=1)

1. Click the button above, then **Create codespace**.
2. Wait ~2 minutes. Everything installs, the Detroit demo data loads, and the app opens in a new browser tab by itself.
3. If the tab doesn't open, go to the **Ports** tab at the bottom and click the 🌐 globe next to port **3000**.

To share the running site with someone else, right-click port 3000 in the **Ports** tab → **Port Visibility → Public**, then send them the URL.
Stop the codespace when you're done (github.com/codespaces) to save your free hours.

## Run on your own computer

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created and seeded automatically on first run.

## Demo walkthrough

Use the dark **Demo Mode** bar at the top to switch roles:

1. **Public Visitor** — landing page → *Find Contractors* → filter by HUD Section 3 / Bonded / Davis-Bacon → open a profile.
2. **Verified Contractor** — *Bid Board* → City/DHC digest tab → *Submit Quote* on a scope → *Capability Statement* → Download PDF.
3. **Admin** — Command Center: approve applicants (the sole-proprietor "jack leg" can't be approved), Sub-Tier COI alerts, CSV digest import, escrow 7-day hold → release.
4. Bonus: `/verify-reference/demo-ref-token` shows the reference growth loop.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Sets up the database if needed, then starts http://localhost:3000 |
| `npm run build` | Production build (zero TS/build errors) |
| `npm run db:seed` | Wipe and reload the Detroit demo data |

Stack: Next.js 16 · TypeScript · Tailwind v4 · Prisma 6 + SQLite · lucide-react · @react-pdf/renderer
