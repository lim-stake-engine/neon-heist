# Art Rescue v4 evidence

This directory contains local engineering evidence for the P0–P2 Art Rescue
checkpoint. It is not owner art acceptance, physical-device evidence, or an
external platform approval.

## Build and scenario

- Scenario URL: `/?fixture=p2&record=true`
- Scenario: one deterministic base round, purchased Blackout entry, then the
  complete eight-spin `fixtureMergeBook` at normal tempo.
- Browser viewport: 1920×1080 CSS pixels; recorded Pixi canvas: 1328×734 pixels.
- The book demonstrates Key contact, vault open, 2×→3× upgrade, merge/Circuit,
  win treatment, result, and Blackout entry without changing production RNG.
- Implementation and evidence checkpoint: commit `92bd47f`. The verified
  production build was generated from the same tracked content; runtime asset
  hashes and master/runtime relationships are recorded in
  [`assets/manifest.json`](../../../assets/manifest.json).

## Live recording

[`video/p2-normal-live.webm`](video/p2-normal-live.webm) was captured in the
browser by one `MediaRecorder`. Its video track comes directly from the running
Pixi canvas via `captureStream(30)`. Its audio track comes directly from the
running `AudioDirector` WebAudio graph through a `MediaStreamDestination`; the
tracks were started and recorded together, and audio was not added in post.

Measured locally on 2026-09-11:

- VP9 video, 1328×734; 897 decoded frames from PTS 0.000 to 30.018 seconds
  (29.88 decoded frames/s over that interval).
- Stereo Opus audio at 48 kHz, PTS 0.138 to 30.015 seconds.
- Audio `volumedetect`: mean −16.9 dB, peak −0.8 dB.
- Browser `requestAnimationFrame` trace: 1,795 usable intervals, mean 16.750 ms,
  p50/p95 16.7 ms, p99 16.8 ms, maximum 166.7 ms, one interval over 50 ms.
- Recorder-reported elapsed time: 30.047 seconds; file size: 16,291,407 bytes.

The source timing trace is
[`video/p2-normal-live-frametimes.json`](video/p2-normal-live-frametimes.json).
The contact sheet, nine-frame Key/open inspection, and mechanism close-up are
stored beside it. Clean and diagnostic desktop, portrait, and compact captures
are in [`visual/`](visual/).

## Visual inspection and open defects

The final video and extracted frames were inspected at whole-scene, field, and
mechanism-close-up scales. Raw K remains at its row anchor while a separate copy
travels to the same-column lock; the two shutter leaves move before the core is
revealed; values change from 2× to 3×; and the lower rail appears only after the
join marker. Three concrete defects remain for the next checkpoint:

1. The base and Blackout environments still share one background plus a dark
   overlay instead of a finished paired A/C layered lighting rig.
2. The lower Circuit join is readable but still relies on thin runtime linework
   and a text sum rather than registered connector/bridge material.
3. The Wild core source has no alpha channel. Screen compositing removes its
   black rectangle, but the translucent repeated silhouette needs a clean
   transparent master and a final material pass.

The first next fix is the Wild alpha/material master because it is visible in
every opened-vault close-up and affects both base and Blackout presentation.

## Rejected captures

[`rejected/`](rejected/) retains two superseded recordings as negative evidence:

- `p2-pre-lock-anchor.*`: the Key ended at the wrong vertical lock coordinate.
- `p2-linear-key.*`: the Key translated linearly before the registered arc.

Neither set is current acceptance evidence.
