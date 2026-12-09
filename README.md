# Big Pivot / Sedart Trades Marketplace

Detroit's pre-vetted municipal & commercial contractor marketplace — City of Detroit, Detroit Housing Commission,
UPrep, Continental Management and commercial buyers, matched only with contractors who pass the **"No Jack Legs"** gate.

## ▶ Open the live demo (zero install)

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/stallingsderrick-maker/bigpivot?ref=claude/bigpivot-mvp&devcontainer_path=.devcontainer%2Fbigpivot%2Fdevcontainer.json&quickstart=1)

1. Click the button above. (First time only: click **Create codespace**. After that the same link resumes it.)
2. Wait ~2 minutes. It updates itself to the newest version, installs anything new, refreshes the Detroit demo data if needed, and opens the app in a new browser tab by itself. No deleting or rebuilding needed when new versions are pushed.
3. If the tab doesn't open, go to the **Ports** tab at the bottom and click the 🌐 globe next to port **3000**.

To share the running site with someone else, right-click port 3000 in the **Ports** tab → **Port Visibility → Public**, then send them the URL.
Stop the codespace when you're done (github.com/codespaces) to save your free hours.

## Permanent demo website (Render, free)

A always-available demo address (e.g. `https://bigpivot-demo.onrender.com`) — no codespace needed.

1. Create a free account at **render.com** (sign up with GitHub).
2. Click **New → Blueprint**, connect GitHub, pick **stallingsderrick-maker/bigpivot**, and choose branch **`claude/bigpivot-mvp`**.
3. Render reads `render.yaml` and asks for:
   - `SUPER_ADMIN_PASSWORD` and `OPS_DIRECTOR_PASSWORD` — pick real passwords for Derrick and Regina
   - `ANTHROPIC_API_KEY` — optional (full Claude AI for the Co-Pilot)
4. Click **Apply**. The first build takes ~5–8 minutes; then your link appears at the top of the service page.

Good to know (free plan):
- It sleeps after ~15 minutes without visitors; the next visit takes about a minute to wake up.
- Demo data resets to the clean Detroit sample data whenever it restarts or redeploys.
- Every push to `claude/bigpivot-mvp` redeploys automatically.
- A gold **DEMO** banner shows on every page (set `DEMO_MODE=false` only for a real launch).

## Run on your own computer

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The database is created and seeded automatically on first run.

## Team logins

Use **Regina (Admin)** or **Derrick (Admin)** in the dark demo bar. Both land on the same **Admin Dashboard** at `/admin`.
Demo passwords: `regina-demo` / `derrick-demo` — **change them before sharing** (see Going live).

- **Regina** sees the Compliance Queue (W-9, ACORD GL, LARA), Verified Roster, Bid Digest and Workshop (with an event check-in QR code).
- **Derrick** sees the same dashboard plus his private **Architect** drawer: the small dark gavel button bottom-right, or `Ctrl+Shift+D`. Inside: Co-Pilot, Money & Risk Radar, Revenue & 51/49 Forecaster, Energy Pulses, Grant Impact Scorecard, Competitor Radar, Dispute/Reference desks, Escrow Monitor, Pricing, Audit log, Watchdog and **Feature Rollout Switches** to quietly publish any of these onto Regina's dashboard.

## Going live (one-time settings)

Add these as **Codespaces secrets** (github.com → Settings → Codespaces → Secrets) or in `.env.local`. See `.env.example`.

| Setting | What it turns on |
|---|---|
| `SUPER_ADMIN_PASSWORD`, `OPS_DIRECTOR_PASSWORD`, `SESSION_SECRET` | Real passwords for Derrick and Regina (required before sharing the site) |
| `ANTHROPIC_API_KEY` | Full Claude AI for the Co-Pilot and Scope-of-Work drafting (otherwise a built-in demo brain answers) |
| `GITHUB_TOKEN` | Confirmed Co-Pilot site changes open a GitHub pull request; with the `ANTHROPIC_API_KEY` **repository secret** set, Claude implements it on that branch (`.github/workflows/claude.yml`). Codespaces provides a token automatically |
| `BID_FEED_URL` | Pulls a live bid CSV; if it fails, the board keeps serving cached rows and the watchdog alerts Derrick |

Still simulated in this build: Stripe payments, email/SMS delivery (logged in the notification center), LARA lookups, and W-9/COI file storage.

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
