# Release status

Status: **WORK IN PROGRESS — remediation R0/R1 implemented, not accepted**.

The previous release-candidate claim and previous 79/100 art score were rejected
by remediation package 3.0. No earlier screenshots, manifests, or local PASS
labels may be used as acceptance evidence for the repaired build.

Verified locally on the remediation branch so far:

- R0 source snapshot and regression intake are present;
- all five TypeScript audit regressions and all three Python integrity probes pass
  without weakening their rejection invariants;
- the TypeScript suite passes 31 tests, type/Svelte checks report no errors or
  warnings, and the production build completes on Node 24;
- production bundle inspection finds no QA fixture IDs or local provider class;
- R1 uses one round controller for request, replay-prefix hydration, presentation
  checkpoints, settlement, and bounded reconciliation;
- a new 5×4 browser render was inspected at 1920×1080 and 390×844, but it is
  engineering evidence only and does not satisfy the R3 art gate.

R2–R5 remain open. Most symbol art still uses rejected temporary atlas material,
the complete A/B/C scene identity is not rebuilt, shared math probability identity
is not yet reverified, the full 100k catalogs have not been rerun against the final
implementation, and the acceptance matrix has not been completed.

External staging, moderation, physical-device, brand/legal, and owner acceptance
remain blocked as described in the blocker file. Math outputs remain draft while
the publication marker exists.

## Sources and evidence

- [Known blockers](../release/known-blockers.md)
- [Verification report](../docs/implementation/verification.md)
- [Remediation source page](sources/remediation-v3.md)
- [Audit regression tests](../tests/audit-regressions.test.ts)
- [New visual evidence](../docs/evidence/remediation/visual/)
