# Neon Heist

Neon Heist is a 5×4 fixed-line slot implementation for the Stake Engine contract described by TZ 2.0. The repository separates authoritative game rules, wire normalization, deterministic playback, the browser client, and offline mathematics.

Current status: all locally executable work for Packages A–F is assembled. The browser has an isolated fixture build for deterministic QA; production mode never invents a payout and remains blocked until launched with a valid Engine session and confirmed wire fixtures. The 100k-per-mode math outputs pass local verification but remain explicitly non-publishable until Engine validation and risk approval.

Project knowledge is maintained as an LLM Wiki. Start with [`wiki/index.md`](wiki/index.md); repository documentation rules and ingest/query/lint workflows are defined in [`AGENTS.md`](AGENTS.md). Raw source snapshots under `docs/source/` are immutable.

## Requirements

- Node.js 24 or newer
- pnpm 11 (the exact dependency graph is in `pnpm-lock.yaml`)
- Python 3.12 or newer
- `zstd` command line tool for math-book packaging

## Install and verify

```bash
pnpm install --frozen-lockfile
pnpm check
pnpm test
pnpm build
python3 math/verify.py
```

These commands were executed on 2026-09-09 with Node 24.19.0, pnpm 11.19.0 and Python 3.12.14. Results are recorded in `docs/implementation/verification.md`.

## Run the browser client

The isolated local fixture build is the only build that exposes synthetic outcomes:

```bash
pnpm fixture
```

Open `http://127.0.0.1:5173/?lang=en` or append `lang=ru` and `social=true` for the other dictionaries.

Production development mode is intentionally blocked without Engine launch parameters:

```bash
pnpm dev
```

The required live URL includes `sessionID`, `lang`, `device`, and `rgs_url`. Never put a real session ID in logs, screenshots, repository files, or issue reports.

## Generate and verify math books

```bash
python3 math/generate_catalog.py --count 100000 --output math/output/draft
python3 math/verify.py --books math/output/draft/books_base.jsonl.zst --weights math/output/draft/lookUpTable_base_0.csv --cost 1
python3 math/verify.py --books math/output/draft/books_bonus.jsonl.zst --weights math/output/draft/lookUpTable_bonus_0.csv --cost 100
python3 math/report.py --dir math/output/draft
python3 math/verify_shared_scenarios.py --dir math/output/draft
python3 math/session_report.py --dir math/output/draft --runs 20000
```

Generation is deterministic from the versioned seed. The verifier independently evaluates every reveal and does not call the TypeScript payout evaluator. The 100k run, exact report, session risk checks and common scenario audit are complete; platform validator, approval and math freeze remain external blockers.

## Structure

- `apps/game` — Svelte DOM UI and PixiJS scene.
- `packages/contracts` — strict event and raw RGS schemas plus exact money conversion.
- `packages/rgs-client` — thin HTTP boundary, casing/unit normalization and replay fetch.
- `packages/game-core` — round state machine, recovery and reconcile behavior.
- `packages/replay-core` — deterministic, idempotent reducer shared by live and replay.
- `packages/rules` — browser-side evaluator generated from the shared rule source.
- `math` — independent Python evaluator, generator, verifier and exact report.
- `assets` — image/audio masters, manifests and provenance.
- `evidence` — accepted browser captures and QA evidence.
- `release` — reviewer guide, matrices, blockers and handoff hashes.
- `docs/implementation` — requirements, decisions, verification, blockers and checkpoint.
- `docs/source/tz-v2.0` — extracted source text, tables, images and internal render QA.
- `wiki` — maintained, interlinked product knowledge and append-only documentation log.

## External release blockers

Live Engine credentials/fixtures, the authenticated submission checklist, provider brand assets, title clearance, platform validator results, and physical iOS/Android measurements must be supplied or performed in the authorized environments. No publication, external submission, purchase, or real-money action is performed by these commands.
