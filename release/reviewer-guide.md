# Neon Heist reviewer guide

## Reproduce the local candidate

Use Node 24+, pnpm 11, Python 3.12+ and zstd. Run `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm check`, `pnpm build`, then the math verification commands in the root README.

For deterministic visual QA run `pnpm fixture` and open `http://127.0.0.1:5173/?lang=en`. Use `lang=ru`, `social=true`, and an unknown language to verify dictionary selection. The fixture build is explicitly non-financial and is excluded from production output.

## Required review order

1. Verify `rules.v1.json`, TypeScript rules tests and independent Python verifier.
2. Verify both 100k catalogs and exact weight tables; confirm `DRAFT_NOT_FOR_PUBLICATION` remains until Engine approval.
3. Exercise base Key→raw reveal→Wild→Circuit and the 100B purchase confirmation/eight-spin neutral result.
4. Review normal/fast/reduced, mute, rules, details, social terminology and 1920/390/320 layout.
5. Launch production only through authorized Engine parameters. Inspect authenticate, active-round resume, ambiguous play/end reconciliation and replay with session IDs removed from evidence.
6. Complete `art-matrix.csv`, physical performance profiling and `mod-matrix.csv`; do not submit while any P0/P1 or required blocker remains.

After rebuilding production and the draft math directory, run
`pnpm handoff:manifest` and then
`shasum -a 256 -c release/handoff-manifest.sha256`. The source commit recorded
in the manifest is the exact implementation checkpoint used for the generated
artifacts; this local hash check is not a clean-checkout rehearsal.

Authoritative versions: rules `NH-RULES-2.0` from `math/config/rules.v1.json`;
visuals `NH-VIS-3.0-draft`; audio `NH-AUD-1.1-draft`; engineering math
`0.1.0-draft` pending platform validation and freeze. The mutable acceptance
matrix is `release/acceptance.csv`; `PARTIAL` is not a pass.
