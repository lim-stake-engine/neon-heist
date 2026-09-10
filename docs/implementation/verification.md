# Neon Heist verification

Commands and results are appended only after execution. Planned checks are not recorded as passed.

## Source intake

- `tools/extract_docx.py ...`: PASS — 506 paragraphs, 30 tables, 5 media files.
- DOCX render: PASS — 69 page PNGs produced for source inspection.
- Embedded media inspection: PASS — all five images opened at original resolution.

## Platform references

- Stake Engine RGS, Wallet, Replay and Math File Format pages read on 2026-09-09.
- `engineio/ts-client` HEAD: `df9e126d79b3fe1ef353f4fac9c1699cd79a4d3e`.
- Live/authenticated integration: NOT RUN — BLOCKED_ENGINE.

## Automated implementation checks

- `pnpm test`: PASS — 11 files, 48 tests. Covers rules examples, 3,125 vault states, CAP, exact bigint money, schemas, RGS casing/retry, reducer idempotence, controller reconcile, varied/natural fixture books, audio lifecycle and the shared presentation clock.
- `pnpm check`: PASS — all six workspace projects; `svelte-check` reports 0 errors and 0 warnings.
- `pnpm build`: PASS — production bundle built with Vite 8.2.2; fixture book IDs/labels are absent from `dist`.
- `pnpm assets:verify`: PASS — 13 visual assets, OGG+MP3 runtime audio and exact manifest hashes; public payload 6,102,490 bytes.
- `pnpm production:verify`: PASS — 85 files, 6,868,260 bytes; seven fixture/QA tokens absent.

## Math

- Independent base verifier: PASS — 100,000 books, total weight 1,125,899,906,842,624, RTP 96.49999999%.
- Independent bonus verifier: PASS — 100,000 books, 256 unique canonical event streams, same total weight, RTP 96.48584617% (within the ±0.02 percentage-point calibration tolerance).
- Exact report: PASS — base SD 21.2582 full mode costs (TZ guide 15–35), hit 34.0%, P0 66.0%, and bonus RTP contribution 32.00000000 percentage points; bonus SD 3.5169 mode costs.
- Shared scenario audit: PASS — exact normalized `Fraction` equality for every one of 256 scenarios. Full canonical uncapped raw-grid sequences, including 72 retrigger scenarios, match; CAP books are checked as canonical prefixes. Normalized distribution SHA-256 is `41a4ca7a4ea215dd22d266f7131936e63242551a602ca94300a7b3da973da030`.
- CAP compatibility: PASS — base `63/268435456` (guide 1/1m–1/5m) and purchase `21/262144` (guide 1/10k–1/50k).
- Session simulation: PASS — deterministic seed, 20,000 sessions each at 50/100/250 rounds; net, drawdown, no-Blackout and zero-streak distributions saved in `math/output/draft/session-report.json`.
- Draft package manifest: PASS — 11 required artifacts, 15,195,267 bytes, individually hashed in `release/math-artifacts.json`.
- Handoff manifest: PASS_LOCAL — tracked source, production-build and draft-math files are hashed against the source commit recorded in the manifest; `shasum -a 256 -c` passes. A separate clean-checkout/artifact-fetch rehearsal remains not run.
- Publication/Engine validator: NOT RUN — `DRAFT_NOT_FOR_PUBLICATION` remains present.

## Browser and visual checks

- CUA browser: PASS — 5×4 grid, Key readable before overlay, two parallel openings, persistent central purchase vault, details, repeated result-to-next-round control.
- Social/locale: PASS — EN fallback for unknown `lang`; social EN and social RU use play/base-amount/coin terminology in main and purchase dialog.
- Responsive captures inspected at 1920 desktop, 1366 desktop, 390 portrait, 320 compact and 844×390 landscape. The compact and landscape renders keep the full field, controls and cost visible.
- Natural entry fixtures: PASS — three/four/five Scatters award 8/10/12 spins; dedicated mobile/desktop captures inspected.
- Normal-speed walkthrough: PASS_LOCAL — H.264, 1366×768, 10 fps, 35.8 seconds. It records six varied base rounds, two consecutive equal final grids and a complete purchased eight-spin Blackout. This is browser-emulation evidence, not a physical-device result.
- Purchase fixture: PASS — exactly 8 bonus spins and neutral 1B result at 100B mode cost; no profit celebration.
- Original art: selected runtime PNGs inspected; Key, Blackout, atlas and Vex have real alpha. Runtime manifest hashes are in `assets/manifest.json`.
- Physical iOS/Android and GPU profiling: NOT RUN — BLOCKED_DEVICE.

## Audio

- Generator: PASS — 48 kHz WAV masters, 78.36735-second 32-bar loop at 98 BPM, separate base/Blackout stems, 18 mandatory IDs and three variants for frequent sounds.
- Browser exports: PASS — OGG and MP3 sets generated; base music measured −18.02 LUFS and −8.53 dBTP (under the −1 dBTP ceiling).
- Lifecycle tests: PASS — codec preference/fallback, voice cap/release, mute/visibility cleanup and active Blackout stem resume.
- Subjective mix review on physical speakers/headphones: NOT RUN — external review required.
