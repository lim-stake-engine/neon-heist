# Math and validation

The math toolchain is independent of the TypeScript client. Versioned JSON rules
feed a Python evaluator that generates weighted base and bonus catalogs. A second
verification path reads every packaged book and independently recomputes grid
dimensions, vault groups, wins, key transitions, counters, scatter awards, cap
handling, event lifecycle, and payout without importing the generator evaluator.
It also requires exact unique identifier sets across books, lookup tables, and
CSV weights.

The remediated draft contains 100,000 books per mode and reports for volatility,
hit/zero behavior and 50/100/250-round sessions. An explicit 256-scenario
integer kernel defines the conditional natural-three/purchase distribution. The
auditor proves exact normalized `Fraction` equality scenario by scenario, checks
the complete uncapped raw-grid sequences including retriggers, and treats
CAP-ended books only as verified prefixes of those canonical sequences. The
repaired verifier also passes the three supplied adversarial integrity probes.
The browser rules tests enumerate every five-vault value state.

Verified locally on 2026-09-10: base RTP is 96.50000000%, purchased Blackout RTP
is 96.48584617%, and base bonus contribution is 32.00000000 percentage points.
The exact CAP probabilities are within the source guide ranges. These figures
belong to the current deterministic draft artifacts listed in the release math
manifest, not to an approved/frozen production model.

These outputs are engineering evidence, not approved production mathematics.
`DRAFT_NOT_FOR_PUBLICATION` remains authoritative until the platform validator
and risk owner approve the catalogs. Current measured results and commands live
in the verification report rather than being copied across multiple wiki pages.

## Sources and evidence

- [Rules configuration](../math/config/rules.v1.json)
- [Independent verifier](../math/verify.py)
- [Verification report](../docs/implementation/verification.md)
- [Draft artifact manifest](../release/math-artifacts.json)
- [Shared-scenario verifier](../math/verify_shared_scenarios.py)
- [Release status](release-status.md)
