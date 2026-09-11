# Neon Heist wiki

This is the maintained entry point for project knowledge. Read this page first,
then follow the smallest relevant set of links.

## Product

- [Project overview](overview.md) — product scope, current implementation shape,
  and the boundary between local completion and platform release.
- [Game rules](game-rules.md) — 5×4 fixed-line mechanics, vaults, Circuit Wild,
  Blackout, purchase, and payout cap.
- [Architecture](architecture.md) — workspace boundaries and authoritative data
  flow from Engine or fixtures to deterministic presentation.
- [RGS and recovery](rgs-and-recovery.md) — wire normalization, exact money,
  retries, reconciliation, and replay behavior.
- [Math and validation](math-and-validation.md) — independent catalogs,
  verification model, simulations, and publication boundary.
- [Art, audio, and UX](art-audio-ux.md) — visual/audio system, localization,
  motion contracts, responsiveness, and acceptance gaps.
- [Release status](release-status.md) — canonical current status, evidence, and
  blockers. Other pages should link here instead of duplicating volatile state.

## Sources

- [TZ 2.0](sources/neon-heist-tz-v2.md) — source inventory, authority, extraction,
  and links to the immutable raw snapshot.
- [Remediation package 3.0](sources/remediation-v3.md) — rejected baseline,
  R0–R5 repair contract, A/B/C targets, regressions, and acceptance matrix.
- [Art Rescue 4.0](sources/art-rescue-v4.md) — current A01–A15 audit, registered
  scene contract and P0–P4 production order.

## Operations

- [Wiki log](log.md) — append-only chronology of ingests, updates, queries, and
  lint passes.
- [Repository schema](../AGENTS.md) — rules for maintaining this wiki.
