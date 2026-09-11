# Release status

Status: **WORK IN PROGRESS — R0/R1 and locally executable R4 checks complete;
Art Rescue P0–P2 locally evidenced; not owner-accepted or publishable**.

The previous release-candidate claim and previous 79/100 art score were rejected
by remediation package 3.0. No earlier screenshots, manifests, or local PASS
labels may be used as acceptance evidence for the repaired build.

Verified locally on the remediation branch so far:

- R0 source snapshot and regression intake are present;
- all five TypeScript audit regressions and all three Python integrity probes pass
  without weakening their rejection invariants;
- the TypeScript suite passes 53 tests, type/Svelte checks report no errors or
  warnings, and the production build completes on Node 24;
- production bundle inspection finds no QA fixture IDs or local provider class;
  the current build is 7,516,983 bytes and the public runtime payload is
  6,743,458 bytes;
- R1 uses one round controller for request, replay-prefix hydration, presentation
  checkpoints, settlement, and bounded reconciliation;
- Art Rescue P0/P1 now use one connected five-window cabinet and one shared
  `LayoutModel`; exact reference-profile cell-centre tests and the supplied
  win-path regression pass, and real-client diagnostic views were inspected at
  1920×1080, 390×844 and 320×568;
- generated four-channel Wild and registered two-leaf shutter assets replace the
  former procedural hero panels; Key travel, shutter close/open, marker-gated
  Circuit reveal, persistent joined circuits and reduced-motion crossfade are
  implemented on the shared presentation clock;
- a 30.018-second normal-speed P2 browser recording contains 897 decoded VP9
  frames (29.88 frames/s over its measured PTS interval) and a live stereo Opus
  stream from the same `MediaRecorder`; it covers Key contact, open, 2×→3×
  upgrade, Circuit merge, result and purchased Blackout, with a 16.8 ms browser
  frame-time p99 and one interval over 50 ms; implementation and evidence are
  bound to checkpoint commit `92bd47f`;
- a new 5×4 browser render, separate ten-symbol family, Blackout Continue,
  natural-three/four/five, retrigger, merge, and settled CAP paths were inspected
  across desktop, portrait, compact and landscape emulation;
- a 35.8-second 1366×768 normal-speed walkthrough records varied rounds,
  consecutive equal final grids and a complete purchased eight-spin Blackout;
- the final local draft math run contains 100,000 books per mode. Independent
  verification and the exact 256-scenario shared-kernel proof pass; all 11 math
  outputs have hashes in `release/math-artifacts.json`.

R2/R3 remain partial because the background/Vex and Blackout world are not yet a
complete layered A/C-paired final rig. The connected cabinet, Wild and shutters
remain local drafts pending human review. The P2 recording requirement is now
locally evidenced, but the Wild core still needs a clean alpha/material master,
and the Circuit rail still uses thin runtime linework rather than a registered
connector/bridge asset. The mutable
acceptance matrix distinguishes local passes, partial evidence, not-run work and
external blockers. Recovery/replay browser fault recordings, decoded-texture and
frame profiling, physical-device checks, subjective audio listening and owner
art acceptance remain unresolved.

Art Rescue 4.0 supersedes previous local visual PASS labels for acceptance. Its
A01–A15 audit is the active production checklist. The immediate local target is
the remaining Wild/Circuit/environment material pass on the registered machine
before broader P3/P4 release work.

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
- [Normal-speed walkthrough](../docs/evidence/remediation/video/r5-normal-walkthrough.mp4)
- [Art Rescue source page](sources/art-rescue-v4.md)
- [Art Rescue P0–P2 evidence](../docs/evidence/art-rescue-v4/README.md)
