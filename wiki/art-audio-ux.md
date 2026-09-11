# Art, audio, and UX

The previous runtime visual set was rejected again by Art Rescue 4.0. The local
P0–P2 checkpoint binds the scene to the supplied A/B/C target references: one connected
five-camera machine, the specified H1–L4/K/S symbol family, persistent vertical
Wild mechanisms, and Vex on the right. The runtime now uses a single generated
five-window cabinet, generated masked two-leaf shutters and a generated
four-channel Wild core. The old repeated housing is no longer loaded. These are
verified local drafts, not art-owner accepted assets.

One `LayoutModel` maps the registered desktop, portrait and compact contract to
all 20 cell rectangles and centres, column masks, symbol body limits, lock/core
anchors, Circuit rail and payline points. Symbols are fitted to audited visible
body bounds rather than their padded source canvases. The actual client was
inspected with the diagnostic overlay at 1920×1080, 390×844 and 320×568; the
cabinet, four rows, Circuit rail, result, money and controls remain inside their
registered regions. The compact HUD no longer pushes controls below 568 px.

Motion is expressed as M00–M12 timeline contracts with explicit durations,
markers, and end states. The scene and named tracks share one clock; hide pauses
elapsed time and idempotent skip applies the final snapshot without creating a
request. Normal, fast, and reduced modes change presentation timing without
changing authoritative events. Audio is deterministic original
synthesis at 98 BPM with separate base/Blackout layers, browser exports, variant
selection, volume controls, mute, and a bounded voice pool.

The same clock now presents deterministic reel filler rather than a translated
copy of the final grid, body-bound settling, Key travel from its cell through the
registered lock toward the core, masked shutter close/open, Wild reveal and
Circuit activation only at `bridge_join`. Reduced-motion Spin is a crossfade and
does not animate reel travel. A local request-intent lock is set before M12 so a
second click cannot enter the controller while the first request is awaiting its
pre-round presentation.

Runtime art uses inspected WebP Q88/alpha-100 derivatives while the original PNG
sources remain in `assets/masters`; the entire public directory is 6,743,458 bytes before
transport compression. Audio selects OGG Vorbis when supported and falls back to
MP3, clears paused voices on mute/hidden/dispose, and resumes both base and active
Blackout stems. Listening and target-browser codec checks remain open.

The UI has EN/RU normal and social dictionaries, unknown-language fallback,
responsive layouts, exact 5×4 geometry, rules/settings/details, a purchase
confirmation, a gated Blackout intro, real fixture balance accounting, bet-level
selection, and event-level win inspection. Fresh browser captures are remediation
engineering evidence only; physical-device profiling and the art threshold have
not passed. The Art Rescue P2 recording is a 30.018-second canvas sequence with
897 decoded frames and a live stereo Opus track from the same browser recording.
It covers a base round, purchased Blackout, Key contact, open, 2×→3× upgrade,
Circuit merge, win and the complete eight-spin result. Browser frame timing has
a 16.8 ms p99 and one interval over 50 ms; this is desktop engineering evidence,
not physical-device profiling. The older 35.8-second silent/10-fps remediation
walkthrough remains historical evidence only.
See
[Release status](release-status.md).

## Sources and evidence

- [Art provenance](../docs/art/README.md)
- [Image-generation prompts](../docs/art/imagegen-prompts.md)
- [Art manifest](../assets/manifest.json)
- [Audio manifest](../assets/audio/manifest.json)
- [Art acceptance matrix](../release/art-matrix.csv)
- [Remediation visual contract](../docs/source/remediation-v3/contracts/visual-contract.json)
- [Art Rescue 4.0](sources/art-rescue-v4.md)
- [Registered layout contract](../docs/source/art-rescue-v4/contracts/scene-layout-v4.json)
- [Layout tests](../tests/layout-model.test.ts)
- [Win-path regression](../tests/audit-v4-win-path.test.ts)
- [Art Rescue P0–P2 evidence](../docs/evidence/art-rescue-v4/README.md)
