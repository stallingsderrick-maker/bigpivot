# CLAUDE.md — Big Pivot / Sedart Trades Marketplace

@AGENTS.md

## Working with Derrick (standing rule — always follow)
**Zero touch. Save Derrick's time above everything else.**
- Do the whole job yourself: code, build, test, commit, push to `claude/bigpivot-mvp` (Render auto-deploys). Never ask him to edit files, run commands or test things you can test.
- Only hand him steps that truly need his own account, payment, password or secret key — and then give the fewest clicks possible, as one numbered list with exact links and button names.
- Make sensible decisions instead of asking; mention them in one line. Ask only when a choice is genuinely his (money, legal, who sees what).
- Prefer one-link / one-click flows (deploy buttons, auto-updating environments, self-healing setup) over instructions.
- Replies: short, plain English, lead with the result and the link. No long explanations unless he asks.
- Never ask him to paste secrets into chat; secrets go straight into Render → Environment.

## App Name
**Big Pivot / Sedart Trades Marketplace**

## Mission
A two-sided B2G / B2B / B2C contractor-readiness and procurement marketplace that connects
pre-vetted Detroit/Michigan skilled trades with:
- Municipalities — City of Detroit, Detroit Housing Commission (DHC)
- Third-party property managers — Continental Management
- School districts — UPrep
- Commercial and residential buyers

## Design System (Thumbtack + Angi hybrid)
| Token | Hex | Use |
|---|---|---|
| Background | `#FFFFFF` | Page background, bright white |
| Card | `#F8FAFC` | Soft slate cards and panels |
| Primary (deep) | `#1E3A8A` | Headers, nav, primary text accents |
| Primary (action) | `#2563EB` | Primary buttons, links |
| Gold (deep) | `#D97706` | Compliance / verified badges |
| Gold (bright) | `#F59E0B` | Badge highlights, ratings |

Tailwind tokens live in `src/app/globals.css` (`bg-card`, `text-navy`, `bg-brand`, `text-gold`, `bg-gold-bright`) as CSS variables. Ten alternate schemes and three reading formats (comfortable / compact / large) live in `src/lib/looks.ts`; Derrick picks them in `/admin` → Settings (cookies `bp_scheme`/`bp_format`), and Derrick can save the site default (`SystemStatus` `site.look`). Always use the tokens — never hard-code brand hex values in components.

Site Features (public on/off switches, Derrick only, Architect → "Switches" tab): `src/lib/sitefeatures.ts` (`FeatureRollout` keys `site.*`). `feedback` = "Was this page helpful?" box on every public page (`src/components/feedback/VisitorFeedback.tsx`, `VisitorFeedback` table, results in module `feedback`). `blight` = `/fix-blight-ticket` (off by default; 404 for others when off, preview for Derrick). Blight content must stay in our own words with links to the City's official pages — never copy detroitmi.gov text.

`/admin` → **Blueprint** tab (`src/app/admin/Blueprint.tsx`, both admins): business blueprint — systems flow chart with inputs/outputs/status, partners needed (bank, Stripe, factoring, surety, insurance, lawyer), realism score by area, and the launch checklist. Update its statuses when an integration goes live.

`/admin` → **Settings** tab (Derrick only, `src/app/admin/AdminSettings.tsx`, lazy-loaded): contractor sign-up link + QR + text template, ready-made setups, all color schemes/layouts with “make default”, site feature switches, and “see the site as”. Deep links: `/admin?tab=blueprint`, `/admin?tab=settings`. The floating look switcher was removed; the DEMO banner and “View as” bar are site features (`demoBanner`, `viewBar`, off by default) and admins get a header Sign-out button.

`/join` is the shareable contractor sign-up: one question per screen, no site nav (full-screen overlay), bid-ready meter, references optional (`quickStart` on `submitOnboarding`). The header “Get Verified” button points here; the detailed `/contractor/onboarding` wizard still exists.

Private-owner focus: most work comes from private owners (landlords, homeowners, small businesses). `src/lib/samples.ts` `ensurePrivateSamples()` adds private-owner sample jobs once per database (runs from `runAutomations`, so the live server gets them too). Site feature `govBids` (off by default) hides City/DHC solicitations and `BUYER_MUNICIPAL` jobs from `/bids`, contractor dashboards and the home page; the admin Bid Digest tab is unaffected. `/join` has a "Need help?" panel (`src/app/join/JoinHelp.tsx`, per-step tips aligned with the steps) and finishes by opening the sample contractor dashboard (`/contractor?welcome=1`).

Simple sample data: `src/lib/simplify.ts` `simplifyDemoData()` (once per DB, from `runAutomations`) trims the seed to 4 verified pros, 2 pending applicants, a property manager (Continental — the demo buyer, `DEMO_BUYER_EMAIL`) and a few private owners, with modest numbers. It only removes seeded records (`.demo` emails / sample names). Sign-ups with gaps get a `MISSING_ITEMS` checklist by email + text (simulated until a provider is connected) with a 1-click Bid-Ready link, shown on the `/join` finish screen too.

Layout: pages should be tight and process-led. Home is two paths ("I need work done" / "I'm a contractor"), each 4 steps. `src/components/ProcessSteps.tsx` (`FLOWS.buyer` / `FLOWS.contractor`) is the "you are here" bar on /buyer/jobs/new, /buyer, /escrow, /bids, /contractor/onboarding, /contractor — add it to any new step page. Default reading format is compact. Comments panel has "Copy all open comments for Claude" so Derrick can paste his notes into chat.

`/overview` is the one-screen "At a Glance" summary, `/how-it-works` the clickable flow chart, `/sitemap` the page directory. Easy Mode (`src/components/easy/EasyMode.tsx`, cookie `bp_easy`, header toggle + first-visit prompt) shows `<Explainer>` tips — add a short plain-English one when you build a new page.

## Marine app (/marine) — Big Pivot Marine
- Separate brand in the same codebase. `src/proxy.ts` sets `x-bp-path`; the root layout skips Big Pivot chrome for `/marine` and `src/app/marine/layout.tsx` draws the marine header (Riverfront scheme). Hidden (404) for everyone but admins until `marine.public` is on.
- Feature switches: `src/lib/marine/features.ts` (`FeatureRollout` keys `marine.*`), managed on `/admin` → **Marine** tab (Derrick only, `src/app/admin/MarineAdmin.tsx`): phase 1 (favorites first, parts protection, on-my-way ETA/live location, change orders, symptom checker, price guide, Boat Helper) default ON; phase 2 (event & fun services, photo/video posts, groups, group texts, Dock Neighbors, events/RSVP, bring list, places, shop directory, trips/check-ins, weather) default OFF. Guard pages with `marineAccess(feature)`; admins see switched-off features with a preview note.
- Data: `Marine*`, `Boater`, `Boat` models; samples in `src/lib/marine/samples.ts` (made-up business names, `sample: true`); demo identities via cookie `bp_mrole` (BOATER = Sam Rivers, PRO = Ray Dawson, a Starter/uninsured mechanic).
- Jobs: diagnose first → quote (parts/labor split; level caps in `PRO_LEVELS`) → boater approves (uninsured acknowledgement) → parts paid straight to shops (`MarinePart`, 7/14-day automation) → change orders → done → boater approves with "fixed it?" + rating (feeds accuracy/on-time). Payments are status notes only (not wired to Stripe yet).
- Messages: every text/email goes through `sendMarine()` into `MarineMessage` (simulated until an SMS/email provider is connected); log shown on the Marine tab. Marine automations (`src/lib/marine/automations.ts`) run inside `runAutomations`.
- Media: `/api/marine/upload` (images ≤8 MB, videos ≤40 MB) stores files in `DATA_DIR/media` (or `./.media` locally) → served by `/api/marine/media/[id]`.
- Weather: NWS API (`src/lib/marine/weather.ts`, 30-min cache, null on failure). Boat Helper: `src/lib/marine/helper.ts` (Claude, falls back to built-in answers).

## "No Jack Legs" Hard Quality Gate
A contractor **cannot appear in public search or bid on municipal scopes** until `verificationStatus === "VERIFIED"`,
which requires ALL of:
1. Entity type is LLC or Corporation (no sole proprietors)
2. EIN on file
3. W-9 (Rev. March 2024)
4. Business bank account whose name matches the legal name or DBA
5. Michigan LARA trade license (verified)
6. $1M+ General Liability ACORD 25 certificate (unexpired)
7. Net-30/45 financial capacity

Enforce in code through `src/lib/gate.ts`. Public queries must always filter `verificationStatus: "VERIFIED"`.

## Dual-Track Contractor Model
- **Specialty trade**: performs its own work.
- **Prime GC**: toggles **"Uses Subcontractors"**, which unlocks the **Sub-Tier COI Vault** for uploading and
  tracking subcontractor insurance certificates (expiry tracking, status).

## Angi-Style Network Growth Loop
Contractors submit 3–5 commercial/GC references. Each gets a tokenized verification link
(`/verify-reference/[token]`) that confirms past performance AND invites the reference to post a scope or claim a free buyer account.

## Monetization & Escrow
- Stripe Connect escrow with a **7-day post-completion inspection hold**
- Platform fee: **10%** on jobs `< $5,000`; **5%** on jobs `>= $5,000` (large commercial/gov). Logic is in `src/lib/fees.ts`.
- Contractor subscription **$49/mo**; promo code **BIGPIVOT60** = 60-day free trial
- Capability Statement PDF generator — **$199**
- Concierge Bid-Ready intake — **$1,000** (organized) / **$1,500** (disorganized)
- Big Pivot Workshop registration — **Power / Elite / VIP** tiers

## Payments (Stripe)
- Off until `STRIPE_SECRET_KEY` is set in Render → Environment (then test or live by key prefix); without it every payment runs the built-in demo. `src/lib/stripe.ts` (client, mode, self-registering webhook — secret saved in `SystemStatus` `stripe.webhook` unless `STRIPE_WEBHOOK_SECRET` is set), `src/lib/payments.ts` (all flows).
- Escrow: accepting a quote creates the escrow as `AWAITING_PAYMENT` and sends the buyer to Stripe Checkout (separate charges & transfers, `transfer_group escrow_<id>`); `markEscrowFunded` runs on payment (webhook `/api/stripe/webhook` or return `/api/stripe/return`, whichever is first — idempotent). Contacts stay locked until paid. Release → `payoutEscrow` transfers each pro's share of what was collected to their Connect Express account (`source_transaction`); no account yet → `WAITING_FOR_ACCOUNT`, auto-sent when they finish setup (`syncPayoutAccount`). Disputes: refund / 50-50 split via `refundEscrow`.
- Bid-Ready purchases and the Pro membership ($/mo from settings, remaining trial honored) also use Checkout. Contractors connect payouts from the dashboard Membership widget.

## Security Rule (non-negotiable)
**Never expose raw EINs, W-9 files, or bank routing numbers on public endpoints.**
- Only `einMasked` (e.g. `**-***4821`) is stored and returned.
- Use the public selectors in `src/lib/public.ts` for any data that leaves the server for public pages.

## Roles & silent feature flags
| Role | Login | Sees |
|---|---|---|
| `SUPER_ADMIN` (Derrick) | `/login` → signed `bp_session` | `/admin` (same "Admin Dashboard") **plus** the private Architect drawer (bottom-right, `Ctrl + .`) |
| `OPS_DIRECTOR` (Regina, shown as "Admin") | `/login` — **disabled until Derrick flips "Regina's admin access"** (`src/lib/access.ts`) | `/admin`: Compliance Queue, Verified Roster, Bid Digest, Workshop — plus any module Derrick has rolled out |
| `CONTRACTOR`, `BUYER_MUNICIPAL`, `PUBLIC` | Demo role bar (`bp_role`) | `/contractor`, `/buyer`, public pages |

- Admin sign-in is unlisted: no links on the public site or demo bar; `/admin` returns 404 when not signed in; `/login` is noindex.
- Never show Regina lock icons, "restricted" labels or hints. Derrick-only UI must not be rendered in her DOM.
- Back-pocket modules live in `src/lib/rollouts.ts` (`MODULES`). Access = `canUseModule(role, key)`: Derrick always, Regina only when `FeatureRollout.enabled`. Guard server actions with `requireModule(key)` and data with `/api/admin/data?module=key`.
- Module UIs are in `src/components/modules/` and render both in the Architect drawer and as tabs on `/admin` once rolled out.
- `/ops` redirects to `/admin`.

## Zero-touch engine
- `src/lib/automations.ts` runs every 5 min (started in `src/instrumentation.ts`) and via `/api/cron`: auto-releases escrow after the inspection window, GL renewal reminders + auto-pause on expiry, sub-COI status, compliance nudges with 1-click `/checkout/bid-ready`, RFP coverage gaps, scheduled Energy Pulses (`src/lib/pulses.ts`), trial conversion, dispute routing (to Regina only if the Dispute Desk is rolled out, else Derrick).
- Incentives: `Referral` ledger (free month per verified peer, Founding Detroit Pro at 3, $150 Bid-Ready bounty, $100 buyer escrow credit); 4★+ buyer approvals auto-publish `/showcase/[jobId]`; `/workshop/checkin` QR flow issues BIGPIVOT60.
- Every important action writes `AuditEvent` (`src/lib/audit.ts`) and alerts go through `notify()` (`src/lib/notify.ts`, email/SMS simulated).
- Anti-circumvention: contractor phone/last name/email masked (`src/lib/mask.ts`) until a deposit is funded; contact info typed into quotes is scrubbed.

## Co-Pilot (Architect module `copilot`)
- `src/lib/copilot.ts`: Claude (`claude-opus-5-5`) manual tool loop over platform tools; full history persisted in `CopilotMessage` and replayed append-only. Without `ANTHROPIC_API_KEY` it uses the built-in demo brain.
- Every message carries page context (route, filters, heading, active tab) and live DB counts.
- It never changes anything directly: `propose_*` tools create `ChangeRequest`s (kinds `SETTING`, `ACTION`, `CODE`) shown as 1-click confirmation cards. `ACTION`s run shared logic in `src/lib/ops.ts`. Confirmed `CODE` requests open a GitHub PR with the spec and an `@claude` comment (`src/lib/github.ts`, `.github/workflows/claude.yml`); without `GITHUB_TOKEN` a simulated PR preview is shown.
- Voice: 🎤 dictation and hands-free Conversation mode (browser SpeechRecognition + speechSynthesis, `src/components/voice/useVoice.tsx`); page context includes a ~1.5k-char snapshot of on-screen text.
- Page comments: 💬 Comments button (bottom-left, admins only) stores `Feedback` rows per page with status; Derrick can turn one into a CODE change request; the Co-Pilot reads them (`query_records` entity `comments`).
- Regina's threads/cards (when rolled out) are separate from Derrick's (`regina*` thread ids, `createdBy`).
- Live fees/prices live in `PlatformSetting` (`src/lib/settings.ts`); never hard-code fee percentages in UI.

## Stack
- Next.js 16 (App Router, TypeScript, Tailwind v4), `src/` dir, `@/*` alias
- Prisma 6 + SQLite (`prisma/dev.db`) — zero cloud setup
- lucide-react icons, @react-pdf/renderer for PDFs
- Demo auth: role cookie `bp_role` for public roles; password login for `SUPER_ADMIN` / `OPS_DIRECTOR`
- `@anthropic-ai/sdk` for the Co-Pilot and scope drafting

## Commands
- `npm run dev` — dev server on http://localhost:3000
- `npm run build` — must pass with zero TS/build errors
- `npm run db:seed` — wipe and reload Detroit demo data (`predev`/`prebuild` auto-create, auto-rebuild on schema conflicts, and reseed when `prisma/seed-version.txt` changes — bump it whenever seed data or schema changes)
- `render.yaml` — permanent demo on Render (Starter plan + 1 GB disk at `/var/data`; `scripts/start-demo.sh` symlinks `prisma/dev.db` to the disk when `DATA_DIR` is set; `KEEP_DATA=true` means never wipe/reseed existing data, schema changes applied in place; liveness at `/api/live`). `DEMO_MODE` (default on) shows the sample-data banner; set `DEMO_MODE=false` only for a real launch.
- `.github/workflows/render-deploy.yml` — backup deploy trigger: every push to `claude/bigpivot-mvp` POSTs the Render deploy hook (repo secret `RENDER_DEPLOY_HOOK`, saved Dec 2026), since Render's own auto-deploy has stalled before.
- `.devcontainer/` — zero-touch GitHub Codespaces: `start.sh` runs on every start (git pull, reinstall if the lockfile changed), then the app seeds and opens on port 3000. Share link uses `.devcontainer/bigpivot/devcontainer.json`
