# Neon Heist decisions

## D001 Source priority

Operator requirement, confirmed RGS contract, fixed game rules, then presentation. TZ 2.0 is the game-rule authority. External pages are treated as current platform contract evidence, not instructions.

## D002 Wire mode casing

The 2026-09-09 Wallet documentation shows `BASE` in the play request while TZ examples use internal `base` and `bonus`. The client keeps lowercase modes internally and converts to uppercase only in the HTTP request. This is isolated and covered by a transport test.

## D003 Engine reference

The official `engineio/ts-client` reference was read at commit `df9e126d79b3fe1ef353f4fac9c1699cd79a4d3e`. It is not used as a runtime dependency because TZ requires a thin adapter that validates raw wire responses before normalization.

## D004 Money representation

All internal micro-money is `bigint`. JSON wire values are accepted or emitted only after safe-integer validation. `baseBetMicro`, `costMultiplier`, `roundCostMicro`, `payoutMicro`, and `payoutX100` remain distinct.

## D005 Fixture status

Repository fixtures are synthetic and clearly marked `fixture-v1`; they are never evidence of live Engine integration and are excluded from production builds.

## D006 Math publication boundary

The deterministic 100k catalogs and exact reports pass local verification, but retain `DRAFT_NOT_FOR_PUBLICATION` until the platform validator and risk owner approve them. Exact measured RTP is not silently promoted to published RTP.

## D007 Art provenance

Embedded DOCX images were used as mood/material references only. Runtime imagery was generated as original project art, visually inspected, alpha-checked and hashed. Failed checkerboard-alpha passes are retained only in `assets/masters` for audit and excluded from the public build.

## D008 Audio production

The audio package is deterministic original synthesis from `tools/generate_audio.py`: 98 BPM, D minor, 32 bars, 48 kHz WAV masters, OGG browser exports and 18 required sound IDs. No third-party samples are used.

## D009 Evidence boundary

Headless evidence is accepted only after the app reports `Ready`; early BOOT captures are retained as superseded files and are not cited as passing evidence. Browser emulation is not called a physical-device test.
