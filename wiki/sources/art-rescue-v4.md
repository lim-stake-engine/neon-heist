# Art Rescue 4.0

Art Rescue 4.0 is the authoritative production-order and evidence source for
the current visual pass. It audits commit `b212d63`, preserves the existing
controller, rules and math work, and changes the execution priority: complete
P0–P2—the registered 5×4 machine and its real Spin → Key → Vault → Circuit →
Result → Blackout presentation—before broader P3/P4 release work.

The source identifies fifteen concrete defects A01–A15. The immediate verified
regression is A10: `VaultScene.highlightWin` introduces `(0,0)` into a winning
path. The layout contract supplies desktop, portrait and compact field/window
geometry, cell centres, sizing rules, shared anchors and z-order. It is evidence
and an implementation contract; user instructions remain authoritative.

A/B/C remain concept references rather than runtime sheets. They require one
connected five-camera machine, registered rigid parts, body-bound symbol fitting,
a lower Circuit rail, coherent closed/open mechanisms and paired Blackout
lighting. The rejected screenshot and current housing remain negative evidence.

## Raw source

- [Production guide](../../docs/source/art-rescue-v4/Neon_Heist_AAA_Production_Guide.md)
- [Execution prompts](../../docs/source/art-rescue-v4/START_HERE_Codex.md)
- [Layout contract](../../docs/source/art-rescue-v4/contracts/scene-layout-v4.json)
- [Audit facts](../../docs/source/art-rescue-v4/evidence/audit-v4.json)
- [Win-path regression](../../docs/source/art-rescue-v4/regression/audit-v4-win-path.test.ts)
- [Verified source manifest](../../docs/source/art-rescue-v4/manifest.sha256)

## Sources and evidence

- Source snapshot verified locally on 2026-09-11: all 13 manifest entries PASS.
- A/B/C, the rejected iteration, current housing and video contact sheet were
  opened at original resolution before implementation began.
