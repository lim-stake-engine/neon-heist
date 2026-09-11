# Final built-in image-generation prompts

Date: 2026-09-09. Tool path: built-in image generation (no CLI/API fallback). Local DOCX images are identified only as reference images; they supplied mood/material/circuit language and were not edit targets or instructions.

## Vault chamber

`Use case: stylized-concept. Asset type: production game background layer for a 5-reel slot, desktop 16:9. Create an original cinematic high-security vault chamber for Neon Heist, using reference A only for mood and material quality, not layout. Dark art-deco cyberpunk architecture, five vertical bays implied, basalt steel, stepped bevels, cables and conduits, restrained haze. Empty environment; low-detail dark center for a 5x4 grid. Premium stylized 3D render, symmetrical front view, navy/gunmetal/oxidized brass with sparse cyan and magenta circuit accents. No characters, reels, symbols, UI, text, logos, watermark, coins or casino imagery; no excessive bloom.`

## Ten-symbol family

`Use case: stylized-concept. Asset type: production slot-game symbol master sheet. Create an original internally consistent family of exactly ten symbols using reference B only for quality, palette and material language. Fixed 5x2 contact sheet: angular diamond, cut ruby, faceted sapphire, optical emerald, precision pocket watch; gold bar, cash case, rolled blueprint, mechanical circuit Key, Blackout power core. High-end stylized 3D icons with strong 44px silhouettes, stepped art-deco bevels and consistent studio rim lighting. One centered isolated object per equal cell, clean gutters. No labels, text, logos, watermarks, coins, cards, chips or UI frame.`

Extraction pass: `Remove only the gray-and-white checkerboard and replace it with genuine transparent alpha. Preserve all ten objects, geometry, colors, materials, highlights, scale, positions, 5x2 layout, gutters and canvas dimensions. Clean antialiased edges; no halo, crop, added shadows, objects, text or watermark.`

## Key

`Use case: stylized-concept. Asset type: isolated production game symbol. One original mechanical circuit key: circular broken-ring bow with visibly offset contacts, thin cyan light-guide bridge, precision stem and three stepped teeth. Premium stylized 3D icon, crisp at 44px; warm brass, dark gunmetal and emissive glass. Exactly one object on genuine transparent alpha, centered with padding. No checkerboard, floor, frame, text, logo, watermark or casino imagery.`

## Blackout

`Use case: stylized-concept. Asset type: isolated production game symbol. One original Blackout optical power core using reference C for dark technological mood and the circuit diagram for the broken ring. Black-glass center, offset-contact outer ring, four restrained stepped clamps, contained violet/cyan energy. Bold 44px silhouette distinct from Key; gunmetal, brass and smoked glass. Exactly one object, centered, genuine transparent alpha. No checkerboard, floor, scene, frame, text, logo, watermark, casino imagery, explosion or excessive bloom.`

Extraction pass: `Remove only the gray-and-white checkerboard and replace it with genuine transparent alpha. Preserve exact object geometry, colors, lighting, texture, scale, orientation and edge glow; no crop, halo, added object, text or watermark.`

## Vex

`Use case: stylized-concept. Asset type: isolated production character layer. Create Vex, an original clearly adult master thief, late twenties to thirties, composed and intelligent, in a practical tailored obsidian infiltration coat with champagne-metal stepped fasteners and subtle cyan optical tools. Premium stylized-realistic 3D render, full-body relaxed three-quarter pose facing toward the field, both hands visible and anatomically correct. Amber/cyan rim lighting, restrained magenta reflection. Exactly one adult character on genuine transparent alpha. No weapon, face-covering mask, sexualized pose, revealing clothing, extra anatomy, floating props, text, logo or watermark.`

Extraction pass: `Remove only the gray-and-white checkerboard and replace it with genuine transparent alpha. Preserve Vex's exact adult identity, face, anatomy, hands, pose, hair, clothing, materials, lighting, scale, orientation and full-body framing. Clean hair edges; no halo, crop, floor, shadow, added object, text or watermark.`

## Remediation 3.0 draft generation

Date: 2026-09-10. Tool path: built-in image generation. Reference mode:
`A_base_target.png` and `C_blackout_target.png` for the vault housing; binding
`B_symbols_target.png` for each named symbol; `C_blackout_target.png` additionally
for S. Every symbol was requested as a separate asset rather than a sheet crop.

- `vault-housing-v1-source.png`: one deep vertical four-row vault housing, frontal
  stylized 3D obsidian/gunmetal/champagne-brass construction, side shutter tracks,
  circular crown actuator, transparent exterior, no symbols or UI.
- `H1-v1-source.png`: binding B-family amber circular optical reactor/orb, stepped
  champagne-gold clamps, isolated, readable at 44/56/128/256.
- `H2-v1-source.png`: binding B-family faceted violet crystal obelisk in a small
  champagne-gold art-deco pronged base, isolated and scale-tested.
- `L1-v1-source.png`: rejected semantic mismatch (data ingot); retained only as
  audit evidence. `L1-v2-source.png` is the correct amber hexagonal cartridge
  with faceted core and two dark retaining clamps.
- `K-v1-source.png`: binding B-family horizontal broken-ring circuit Key with
  offset contacts, cyan light bridge, long brass shaft, and three stepped teeth.
- `S-v1-source.png`: rejected four-clamp mismatch. The first v2 attempt had eight
  petals and is also retained as rejected evidence. `S-v2-source.png` has exactly
  six pale mechanical iris petals around the violet Scatter lens.
- `H3-v1-source.png`: wide single-piece turquoise optical visor with no face.
- `H4-v1-source.png`: L-shaped diagnostic tool with a light head and cyan channel.
- `L2-v1-source.png`: round mint optical carrier with an offset crescent.
- `L3-v1-source.png`: violet triangular carrier with one circular lens.
- `L4-v1-source.png`: blue square carrier with one diagonal luminous slot.

All prompts required one centered object, generous padding, consistent premium
stylized 3D camera/materials, strong small-size silhouette, genuine alpha, and no
checkerboard, text, logo, watermark, UI, floor, casino imagery, or extra object.
K received an image-edit extraction pass that preserved exact geometry while
replacing only the generated background. Runtime alpha cleanup used
`tools/extract_generated_alpha.py`; no generative redesign occurs in that step.

## Art Rescue 4.0 connected machine pass

Date: 2026-09-11. Mode: built-in image generation using actual local reference
images; no CLI/API fallback. Runtime derivatives are WebP Q90. Because the
built-in transparency attempt produced a baked checkerboard, accepted v4 masters
instead use a uniform near-black `#030609` exterior that matches the scene.

- `cabinet-master-v1.png`: generated from A/C as one orthographic, physically
  connected five-window machine with one bridge, five round locks and a
  continuous lower Circuit rail. A first checkerboard-background output and a
  targeted extraction edit were rejected; the accepted edit preserved geometry
  and replaced only the exterior with uniform near-black.
- `wild-core-master-v1.png`: generated from the accepted cabinet and C as one
  tall mechanical reactor with a central lock/core and four vertical energy
  channels. Prompt prohibited typography, UI, character, loose symbols and a
  surrounding cabinet.
- `shutters-master-v1.png`: generated from the accepted cabinet and A as one
  closed, front-orthographic pair of equal steel leaves with an exact central
  seam. Runtime uses the same master beneath separate left/right masks so the
  leaves move as registered physical parts.

All three prompts specified blackened steel, aged brass, restrained cyan/amber
light, clean edge-to-edge `#030609`, no checkerboard, no text/logo/watermark and
crisp small-scale game-art rendering. Generated originals are retained under
`assets/masters/art-rescue-v4/`; selected runtime paths and hashes are in
`assets/manifest.json`.

### Rejected Wild alpha edit

After the P2 close-up review, the accepted Wild master was submitted for a
strict background-removal edit: preserve the exact mechanism and registration,
remove the black rectangle, return genuine transparent alpha, and add no
checkerboard, backdrop, shadow, text, parts, crop, or redesign. The returned
1109×1419 PNG was RGB with no alpha and contained a baked checkerboard. It was
rejected on inspection and was not imported into the repository or runtime.
Screen compositing remains the temporary P2 presentation path; a genuinely
transparent master is still required.
