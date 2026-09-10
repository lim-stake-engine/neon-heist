# Release status

Status: **WORK IN PROGRESS — remediation R0/R1 locally implemented; R2/R3 partial; not accepted**.

The previous release-candidate claim and previous 79/100 art score were rejected
by remediation package 3.0. No earlier screenshots, manifests, or local PASS
labels may be used as acceptance evidence for the repaired build.

Verified locally on the remediation branch so far:

- R0 source snapshot and regression intake are present;
- all five TypeScript audit regressions and all three Python integrity probes pass
  without weakening their rejection invariants;
- the TypeScript suite passes 40 tests, type/Svelte checks report no errors or
  warnings, and the production build completes on Node 24;
- production bundle inspection finds no QA fixture IDs or local provider class;
- R1 uses one round controller for request, replay-prefix hydration, presentation
  checkpoints, settlement, and bounded reconciliation;
- a new 5×4 browser render, separate ten-symbol family, Blackout Continue,
  natural-three, retrigger, merge, and settled CAP paths were inspected at
  1920×1080 and 390×844; they are engineering evidence, not R3 owner acceptance.

R2 remains partial because the background/Vex and vault mechanism are not yet a
complete layered A/C-paired rig and normal-speed video is missing. R3–R5 remain
open. Shared math probability identity is not yet reverified, the final 100k
catalogs have not been rerun, and the acceptance matrix is incomplete.

External staging, moderation, physical-device, brand/legal, and owner acceptance
remain blocked as described in the blocker file. Math outputs remain draft while
the publication marker exists.

## Sources and evidence

- [Known blockers](../release/known-blockers.md)
- [Verification report](../docs/implementation/verification.md)
- [Requirement map](../docs/implementation/remediation-map.md)
- [Remediation source page](sources/remediation-v3.md)
- [Audit regression tests](../tests/audit-regressions.test.ts)
- [New visual evidence](../docs/evidence/remediation/visual/)
