# Remediation requirement map

Mutable implementation map for remediation package 3.0. `IMPLEMENTED_LOCAL` means
the cited local behavior exists and has automated or browser evidence; it does
not mean owner, staging, device, or release acceptance. `PARTIAL` and `OPEN` are
release blockers until their stated remainder is closed.

| ID | Status | Implementation | Test or evidence | Remaining |
| --- | --- | --- | --- | --- |
| F01 | PARTIAL | Stable layered `VaultView`, one vertical Wild, shutters and contacts in `scene.ts` | R2 desktop/mobile captures | Final split vault rig/core/contact art |
| F02 | IMPLEMENTED_LOCAL | Ten separate H1–L4/K/S runtime masters; rejected L1/S removed | `assets/manifest.json`; R2 captures | Small-size/grayscale sheet and owner review |
| F03 | IMPLEMENTED_LOCAL | Five masked pooled ReelViews with independent stops and fixed frame | `scene.ts`; 35.8-second normal-speed walkthrough | Physical frame profile |
| F04 | PARTIAL | Reel, shutter, Wild and circuit properties animate on the shared clock | clock tests; normal-speed walkthrough | Authored key-travel and upgrade-optics art |
| F05 | PARTIAL | Fractional rejected atlas removed; separate semantic WebP files use explicit content bounds | production build; manifest | packed integer atlas and decoded-texture profile |
| F06 | PARTIAL | Vex moved right; 390 layout no longer leaves a faulty gap or overlaps controls | R2 1920/390 captures | final A-paired environment and 1366/320/landscape matrix |
| F07 | IMPLEMENTED_LOCAL | Blackout entry/Continue, counters, 8/10/12 entry, retrigger and CAP summary | natural3/4/5, retrigger and CAP captures; fixture tests; walkthrough | External gameplay acceptance |
| F08 | IMPLEMENTED_LOCAL | Separate K/S raw-position overlay above persistent Wild | `scene.ts`; merge fixture | precise overlay video |
| F09 | IMPLEMENTED_LOCAL | M12 state reset before each new paid request | `App.svelte`; 10-round port test | browser repeated-round video |
| F10 | IMPLEMENTED_LOCAL | Varied local books and exact test ledger; fixture code dynamically isolated | `demo-port.test.ts`; bundle string gate | separate gallery navigation UI |
| F11 | IMPLEMENTED_LOCAL | Actual win positions and selected line highlighting; applied group display | merge capture; rules tests | visual polish for line routing |
| F12 | IMPLEMENTED_LOCAL | App uses one `RoundController` and shared book player | controller tests | live staging |
| F13 | IMPLEMENTED_LOCAL | `endRound` only for authoritative active round | controller inactive-round test | live staging |
| F14 | IMPLEMENTED_LOCAL | Prefix hydrate and event-completion cursor checkpoints with betID/bounds checks | controller/replay tests | reload browser recording |
| F15 | IMPLEMENTED_LOCAL | Request/book/mode/amount/payout consistency rejected | five audit regressions; RGS tests | real anonymized wire fixtures |
| F16 | PARTIAL | saved fast normalization and controller minimum duration gate | controller clock test | every policy action path and confirmed live units |
| F17 | IMPLEMENTED_LOCAL | real session timer/net; no hardcoded RTP value | browser captures | approved frozen RTP source |
| F18 | IMPLEMENTED_LOCAL | config-driven bet selector and four rule sections with 10 IDs/24 pays/20 lines | Svelte check; browser inspection pending | rules screenshots |
| F19 | IMPLEMENTED_LOCAL | strict event sequence, semantic spin, bonus counters/retrigger/CAP | replay tests; audit regressions | expanded property/fuzz coverage |
| F20 | IMPLEMENTED_LOCAL | verifier independently recomputes rules and lifecycle without generator evaluator | three probes; two final 100k verification runs | Platform validator |
| F21 | IMPLEMENTED_LOCAL | explicit 256-scenario integer kernel shared by natural3/purchase; exact normalized rational equality and full retrigger sequence proof | `shared-scenario-report.json`; normalized hash `41a4ca7a…030` | Risk-owner approval |
| F22 | IMPLEMENTED_LOCAL | unique exact books/weights/CSV ID set checks | Python probe and two final 100k verification runs | Platform validator |
| F23 | IMPLEMENTED_LOCAL | unknown live wallet until auth; immutable recovered RoundContext | controller tests; replay UI | currency-context matrix |
| F24 | PARTIAL | replay uses shared player, releases busy in `finally`, hides unknown wallet | App implementation | replay amount semantics and browser fault matrix |
| F25 | IMPLEMENTED_LOCAL | one bounded reconciliation and one settlement retry | persistent-error controller test | live fault trace |
| F26 | PARTIAL | stable scene uses one pausable clock; skip is idempotent and hidden time excluded | clock tests; desktop/compact/landscape captures | browser hide/resize-during-track recording |
| F27 | PARTIAL | focus trap, Escape, return focus and four dictionaries | Svelte check | full localization audit and accessible canvas state |
| F28 | PARTIAL | hidden/mute cleanup, active Blackout resume, 16-voice release, OGG/MP3 codec selection | `audio.test.ts`; dual runtime exports | browser listening and target-browser codec matrix |
| F29 | PARTIAL | exact six-decimal bigint formatter and non-invented USD/XGC/XSC currencies | formatter tests | local licensed Cyrillic font asset |
| F30 | PARTIAL | rejected RC/79 status withdrawn; mutable acceptance/release matrices and math hash manifest rebuilt | release files; wiki release status | clean-checkout handoff verification and external records |

## Current command evidence

- `pnpm test`: 48 tests passed after audio lifecycle, presentation clock,
  natural-four/five, bigint money and 10-round demo-port additions.
- `pnpm check`: TypeScript and Svelte checks passed with zero diagnostics.
- `python3 math/verify.py`: independent self-test passed over all 3,125 vault
  states and the valid fixture book.
- production bundle string scan: no `LocalRoundPort`, fixture scenario IDs, or
  `demoBaseBooks` in the current 6.87 MB production output.
- final math run: 100,000 base and 100,000 bonus books independently verified;
  exact common-kernel proof passes for all 256 scenarios including retriggers.

## Sources

- [Remediation specification](../source/remediation-v3/Neon_Heist_Remediation_TZ.md)
- [Acceptance matrix](../source/remediation-v3/contracts/acceptance.csv)
- [Current release status](../../wiki/release-status.md)
