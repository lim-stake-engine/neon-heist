# Art, audio, and UX

The previous runtime visual set was rejected. Remediation now binds the scene to
the supplied A/B/C target references: five deep four-row vault housings, the
specified H1–L4/K/S symbol family, persistent vertical Wild mechanisms, and Vex
on the right. A generated replacement vault housing and ten separate semantic
symbol masters are integrated as drafts after alpha cleanup; the rejected
fractional atlas is no longer loaded or shipped. The old environment/Vex artwork
and incomplete vault rig remain temporary and cannot pass R3.

Motion is expressed as M00–M12 timeline contracts with explicit durations,
markers, and end states. The scene and named tracks share one clock; hide pauses
elapsed time and idempotent skip applies the final snapshot without creating a
request. Normal, fast, and reduced modes change presentation timing without
changing authoritative events. Audio is deterministic original
synthesis at 98 BPM with separate base/Blackout layers, browser exports, variant
selection, volume controls, mute, and a bounded voice pool.

Runtime art uses inspected WebP Q88/alpha-100 derivatives while the original PNG
sources remain in `assets/masters`; the entire public directory is 6.10 MB before
transport compression. Audio selects OGG Vorbis when supported and falls back to
MP3, clears paused voices on mute/hidden/dispose, and resumes both base and active
Blackout stems. Listening and target-browser codec checks remain open.

The UI has EN/RU normal and social dictionaries, unknown-language fallback,
responsive layouts, exact 5×4 geometry, rules/settings/details, a purchase
confirmation, a gated Blackout intro, real fixture balance accounting, bet-level
selection, and event-level win inspection. Fresh browser captures are remediation
engineering evidence only; physical-device profiling and the art threshold have
not passed. A 35.8-second normal-speed desktop walkthrough covers varied base
rounds, consecutive equal grids and the complete eight-spin purchased Blackout.
See
[Release status](release-status.md).

## Sources and evidence

- [Art provenance](../docs/art/README.md)
- [Image-generation prompts](../docs/art/imagegen-prompts.md)
- [Art manifest](../assets/manifest.json)
- [Audio manifest](../assets/audio/manifest.json)
- [Art acceptance matrix](../release/art-matrix.csv)
- [Remediation visual contract](../docs/source/remediation-v3/contracts/visual-contract.json)
