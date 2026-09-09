# Art, audio, and UX

The browser uses original project-local runtime art: vault chamber, ten-symbol
atlas, Key, Blackout core, and adult Vex character. Source-document images were
used only as mood and material references. Runtime assets and their hashes are
declared in manifests; rejected checkerboard-alpha passes remain audit-only and
are not shipped.

Motion is expressed as M00–M12 timeline contracts with explicit durations,
markers, and end states. Normal, fast, and reduced modes change presentation
timing without changing authoritative events. Audio is deterministic original
synthesis at 98 BPM with separate base/Blackout layers, browser exports, variant
selection, volume controls, mute, and a bounded voice pool.

The UI has EN/RU normal and social dictionaries, unknown-language fallback,
responsive 1920/390/320 layouts, exact 5×4 geometry, rules/settings/details and a
purchase confirmation. Browser emulation evidence exists, but physical-device
profiling and the internal art threshold have not passed; see
[Release status](release-status.md).

## Sources and evidence

- [Art provenance](../docs/art/README.md)
- [Image-generation prompts](../docs/art/imagegen-prompts.md)
- [Art manifest](../assets/manifest.json)
- [Audio manifest](../assets/audio/manifest.json)
- [Art acceptance matrix](../release/art-matrix.csv)

