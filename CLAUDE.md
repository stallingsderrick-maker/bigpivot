# CLAUDE.md — Big Pivot / Sedart Trades Marketplace

@AGENTS.md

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

Tailwind tokens live in `src/app/globals.css` (`bg-card`, `text-navy`, `bg-brand`, `text-gold`, `bg-gold-bright`).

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

## Security Rule (non-negotiable)
**Never expose raw EINs, W-9 files, or bank routing numbers on public endpoints.**
- Only `einMasked` (e.g. `**-***4821`) is stored and returned.
- Use the public selectors in `src/lib/public.ts` for any data that leaves the server for public pages.

## Roles (strict separation)
| Role | How | Can access |
|---|---|---|
| `SUPER_ADMIN` (Derrick) | `/login` password → signed `bp_session` cookie | `/admin`, `/admin/revenue`, Co-Pilot drawer, pricing/settings, GitHub change requests, `/ops` |
| `OPS_DIRECTOR` (Regina) | `/login` password | `/ops` only: compliance packets, reference checks, disputes, workshop. **No** pricing, code or Co-Pilot |
| `CONTRACTOR`, `BUYER_MUNICIPAL`, `PUBLIC` | Demo role bar (`bp_role` cookie) | `/contractor`, `/buyer`, public pages |

Server actions must check roles with `requireRole()` from `src/lib/role.ts`. Privileged roles never come from `bp_role`.

## Zero-touch engine
- `src/lib/automations.ts` runs every 5 min (started in `src/instrumentation.ts`) and via `/api/cron`: auto-releases escrow after the inspection window, GL renewal reminders + auto-pause on expiry, sub-COI status, stalled-onboarding Bid-Ready offers, RFP coverage gaps, 24-hr closing alerts, trial conversion, dispute routing to Ops.
- Every important action writes `AuditEvent` (`src/lib/audit.ts`) and alerts go through `notify()` (`src/lib/notify.ts`, email/SMS simulated).
- Anti-circumvention: contractor phone/last name/email masked (`src/lib/mask.ts`) until a deposit is funded; contact info typed into quotes is scrubbed.

## Co-Pilot (Super Admin only)
- `src/lib/copilot.ts`: Claude (`claude-opus-5-5`) manual tool loop over platform tools; full history persisted in `CopilotMessage` and replayed append-only. Without `ANTHROPIC_API_KEY` it uses the built-in demo brain.
- It never changes anything directly: `propose_setting_change` / `propose_code_change` create `ChangeRequest`s that Derrick approves. Approved code changes become GitHub issues mentioning `@claude` (`.github/workflows/claude.yml`).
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
- `npm run db:seed` — wipe and reload Detroit demo data (`predev`/`prebuild` auto-create + seed an empty DB)
- `.devcontainer/` — zero-touch GitHub Codespaces: installs, seeds and opens the app on port 3000
