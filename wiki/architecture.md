# Architecture

The pnpm workspace is split so no presentation layer can silently become the
authority for money or outcomes.

- `packages/rules` evaluates versioned 5×4 rules and vault groups.
- `packages/contracts` validates event shapes and converts exact micro-money.
- `packages/rgs-client` is the thin HTTPS boundary and wire normalizer.
- `packages/game-core` owns the round controller and recovery transitions.
- `packages/replay-core` applies events deterministically and idempotently.
- `apps/game` renders the Svelte interface and PixiJS scene.
- `math` is an independent Python evaluator, generator, verifier, and reporter.

The production data flow is Engine response → raw schema validation → normalized
contract → controller/reducer → timeline → scene. Replay enters the same reducer
without a live wallet. Fixture mode substitutes a deterministic local book only
at the boundary and is excluded from the production bundle.

Rules and presentation have separate versions. Event records, not animation
timing, determine final state; reduced motion and visibility pauses therefore do
not change round results.

## Sources and evidence

- [Implementation decisions](../docs/implementation/decisions.md)
- [Workspace packages](../pnpm-workspace.yaml)
- [Verification report](../docs/implementation/verification.md)

