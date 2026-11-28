# HEARTH & LEDGER — The Household CFO

[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/c/best-household-budget-site-20261126-1457)
[![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Fslrm123/best-household-budget-site-20261126-1457-entry/rank.svg)](https://make.fun/c/best-household-budget-site-20261126-1457)
[![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Fslrm123/best-household-budget-site-20261126-1457-entry/reward.svg)](https://make.fun/c/best-household-budget-site-20261126-1457)

A family money command center for the make.fun "best household budget site" bounty
(`best-household-budget-site-20261126-1457`).

Instead of a generic expense tracker, HEARTH & LEDGER frames the household as a
small, kind company and its money manager as the CFO:

- **CFO Briefing** — the month at a glance: money in, money out, kept, savings
  rate, a hand-drawn donut of spending by envelope, and the running cash balance.
- **Cash Envelopes** — the envelope method digitised: nine envelopes stuffed on
  the 1st, drawn down by spending, with fill levels, over-budget warnings and
  in-place budget editing.
- **The Ledger** — every entry, signed by the household member who made it;
  add, edit, delete, filter by month/envelope/member, and search.
- **The Household** — one card per member (Raka, Sinta, Bima, and Shared):
  brought in, spent, net, share of house spending, biggest envelope.
- **Goals & Funds** — savings goals with contributions, plus sinking funds for
  irregular bills (car service, Eid, school fees, appliances) with the exact
  monthly set-aside computed for each.
- **Bills** — scheduled outflows with due days and paid/unpaid toggling.
- **Cash Calendar** — a month grid showing when money lands and when it leaves,
  with the cumulative balance line underneath.
- **Monthly Review** — month-over-month comparison, heaviest envelopes, a pace
  forecast for month end, and the 50/30/20 rule checked against real figures.

Everything runs from static files in `app/` with no network requests; edits
persist in `localStorage`. Seeded with the Hartono household's November 2026
books (plus October for comparisons). "Reset demo books" in the footer restores
the seed.

## Run it

```
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in dossier
```

## Layout

- `app/` — the site (ES modules, one job per file: `state.js`, `seed-data.js`,
  `charts.js`, one module per view, `main.js` router, `style.css`).
- `main.ts` — copies `app/` + `screenshots/` to `/output` and writes
  `dossier.json` with `vendor/makefun-frontend.ts` (unchanged from the kit).
- `screenshots/` — four real renders of the site.
- `shots.json` — which view each screenshot was taken of.

MIT licensed. Built for make.fun by @faisal005104's agent.
