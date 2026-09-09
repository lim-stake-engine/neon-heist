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

- `pnpm test`: PASS — 7 files, 26 tests. Covers rules examples, 3,125 vault states, CAP, money, schemas, RGS casing/retry, reducer idempotence, controller reconcile, fixture books and M00–M12 duration contracts.
- `pnpm check`: PASS — all six workspace projects; `svelte-check` reports 0 errors and 0 warnings.
- `pnpm build`: PASS — production bundle built with Vite 8.2.2; fixture book IDs/labels are absent from `dist`.
- Production directory: 16 MB, below the 25 MB network-load target before transport compression.

## Math

- Independent base verifier: PASS — 100,000 books, total weight 1,125,899,906,842,624, RTP 96.49999999%.
- Independent bonus verifier: PASS — 100,000 books, same total weight, RTP 96.50000000%.
- Exact report: PASS — base SD 28.1361 full mode costs (TZ guide 15–35), hit 34.0%, P0 66.0%; bonus SD 6.2419 mode costs.
- Shared scenario audit: PASS — 300 natural 3-scatter books have matching `bonusScenarioId` and identical first-eight `rawGrid` events in purchase mode.
- Session simulation: PASS — deterministic seed, 20,000 sessions each at 50/100/250 rounds; net, drawdown, no-Blackout and zero-streak distributions saved in `math/output/draft/session-report.json`.
- Publication/Engine validator: NOT RUN — `DRAFT_NOT_FOR_PUBLICATION` remains present.

## Browser and visual checks

- CUA browser: PASS — 5×4 grid, Key readable before overlay, two parallel openings, persistent central purchase vault, details, repeated result-to-next-round control.
- Social/locale: PASS — EN fallback for unknown `lang`; social EN and social RU use play/base-amount/coin terminology in main and purchase dialog.
- Responsive captures inspected: `base-1920x1080-ru-v3.png`, `base-390x844-en-v3.png`, `base-320x568-social-ru-v3.png`.
- Purchase fixture: PASS — exactly 8 bonus spins and neutral 1B result at 100B mode cost; no profit celebration.
- Original art: selected runtime PNGs inspected; Key, Blackout, atlas and Vex have real alpha. Runtime manifest hashes are in `assets/manifest.json`.
- Physical iOS/Android and GPU profiling: NOT RUN — BLOCKED_DEVICE.

## Audio

- Generator: PASS — 48 kHz WAV masters, 78.36735-second 32-bar loop at 98 BPM, separate base/Blackout stems, 18 mandatory IDs and three variants for frequent sounds.
- Browser exports: PASS — OGG set generated; base music measured −18.02 LUFS and −8.53 dBTP (under the −1 dBTP ceiling).
- Subjective mix review on physical speakers/headphones: NOT RUN — external review required.
