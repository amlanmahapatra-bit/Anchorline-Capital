# Anchorline Capital: News-Driven Paper-Trading Pilot

An autonomous system that reads public news and SEC filings, trades a **$100,000 Alpaca paper account**, explains every
trade, emails an evening report, obeys rule changes emailed by the investment head, and serves a live dashboard.
Paper trading only: the code refuses to talk to any host other than `paper-api.alpaca.markets`.

## How it works

```
GitHub Actions / Vercel Cron ──every 5 min──▶ /api/cron/tick  (Bearer CRON_SECRET)
                                                   │
   1 read inbox ─▶ only squad_1@… may change rules (LLM → validated settings patch → applied, logged, acknowledged)
   2 snapshot portfolio, reconcile fills with Alpaca, learn from newly closed trades
   3 market open?  ─▶ manage exits (stop / target / 3-day limit / 10% trim)
                   ─▶ every ~25 min: ingest feeds → LLM picks specific company events → score → size → order
   4 ≥ 7:00 pm IST on a trading day, once ─▶ email the pre-market report (also on quiet days)
```

State lives in Postgres. The dark dashboard (styled after the "Nexus Capital" reference) has four read-only views, each with a guardrails panel (`src/lib/guardrails.ts`):
`/karthik` (full picture), `/families` (all 14 families), `/family/[1-14]` (one family's share), `/anand` (owner summary). The home page shows a preview picture of each (`public/previews`, sample data).

## Brief → where it is enforced

| Requirement in the brief | Where |
|---|---|
| Runs on its own all session | `heartbeat.yml` (5-min) + `vercel.json` (daily backstop) → `engine.tick()`; DB lease prevents overlap |
| Every position opened for a specific news event | `signals.ts`: model must cite item ids that exist; hallucinated citations are dropped; trade row stores the news links |
| Sold within three trading days | `risk.deadlineFromDays` / `decideExit`: entry day = day 1, forced exit by day 3 (final 2 hours, or immediately if missed) |
| No stock > 10% of the portfolio | `risk.sizeEntry` (caps incl. existing holding and pending orders) + `trimAmount` for price drift |
| Never run out of cash | Orders use `cash`, not margin buying power; a 5% reserve; pending buys are counted |
| ≥ 20 completed trades, but quiet days allowed | Conviction threshold (`minScore`) and daily trade cap are settings; skipped ideas are logged with reasons |
| Written, checkable reason for each trade | `trades.thesis` + `trades.news` (headline, source, URL), shown on the dashboard and in the email |
| System chooses sources and learns their trust | `sources.ts` registry; `learning.ts` Beta-posterior trust per source updated on every closed trade; chronically wrong sources are muted |
| Follows Karthik's emailed changes | `mail.ts` + `instructions.ts`; strict schema, bounded values, unknown settings rejected; clarifying reply when unsure |
| Other emails may arrive | Recorded, shown on the dashboard, **never acted on** (including look-alikes failing SPF/DKIM) |
| Evening email, even on quiet days | `report.ts`; sent once per trading day from 08:30 ET (= 7:00 pm IST) |
| Dashboard for Karthik / a family / Mr Anand | `src/app/karthik`, `family/[id]`, `anand`; Karthik's view includes **daily running cost** |

## Setup

1. **Alpaca**: create a *paper* account at alpaca.markets and generate paper API keys.
2. **Database**: add a Postgres (e.g. Neon through the Vercel Marketplace); copy `DATABASE_URL`.
3. **Mailbox**: one mailbox the system sends from *and* reads (Gmail: enable IMAP and create an app password).
4. **Vercel**: import this repo, set every variable from `.env.example`, deploy. Then call the setup endpoint once:
   `curl -H "Authorization: Bearer $CRON_SECRET" https://YOUR-APP.vercel.app/api/cron/setup`
5. **Heartbeat**: add GitHub repo secrets `APP_URL` and `CRON_SECRET`. The workflow in `.github/workflows/heartbeat.yml` then
   ticks every 5 minutes during market hours. (Vercel's free plan allows only one cron run per day, so `vercel.json` holds just a daily backstop.
   On a Pro plan, change its schedule to `*/5 13-21 * * 1-5` and the workflow becomes optional.)
6. Check `/api/health` and `/karthik`.

## Develop

```bash
npm install
npm test          # 35 tests: sizing, exits, learning, paper-only guard, e-mail security, full trade lifecycle
npm run typecheck
npm run dev
```

## Known limits (be honest with the committee)

- **Family allocation is a placeholder**: the brief doesn't give each family's share, so `src/lib/families.ts` splits equally (1/14).
- Orders are placed only in regular trading hours; there is no pre-market trading.
- Only long positions (buy, later sell). Bad news is ignored rather than shorted.
- Scheduling accuracy depends on GitHub Actions (can lag a few minutes under load).
- Learning needs many trades to mean anything; with ~20 trades the trust scores are indicative, not statistical.
- The model reads headlines and summaries, not full articles, to keep costs near zero (about $0.0025 per scan on a Google Flash model).

*Learning exercise. Nothing here is investment advice.*

## Running and checking the live system

- `heartbeat` (GitHub Actions) calls the engine every 5 minutes during US market hours; it keeps going until the workflow is disabled.
- `checks` (manual) runs the setup, AI and one-tick self-checks against the live site; `mailtest` (manual) sends one test email from the system mailbox to the report address.
- Defaults worth knowing: up to 10 new trades a day, about 4% of the portfolio per trade at typical conviction, 10% hard cap per stock, 5% cash reserve, 3-trading-day exit. Karthik can change any of them by email.
