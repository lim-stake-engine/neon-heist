# Math and validation

The math toolchain is independent of the TypeScript client. Versioned JSON rules
feed a Python evaluator that generates weighted base and bonus catalogs. A second
verification path reads every packaged book and independently recomputes grid
dimensions, vault groups, wins, key transitions, counters, scatter awards, cap
handling, event lifecycle, and payout without importing the generator evaluator.
It also requires exact unique identifier sets across books, lookup tables, and
CSV weights.

The pre-remediation draft contains 100,000 books per mode and reports for
volatility, hit/zero behavior, 50/100/250-round sessions, and shared natural vs
purchased Blackout scenarios. Those old outputs are not acceptance evidence.
The repaired verifier passes the three supplied adversarial integrity probes,
but the final catalogs and shared-probability identity still require a new R4
run. The browser rules tests also enumerate every five-vault value state.

These outputs are engineering evidence, not approved production mathematics.
`DRAFT_NOT_FOR_PUBLICATION` remains authoritative until the platform validator
and risk owner approve the catalogs. Current measured results and commands live
in the verification report rather than being copied across multiple wiki pages.

## Sources and evidence

- [Rules configuration](../math/config/rules.v1.json)
- [Independent verifier](../math/verify.py)
- [Verification report](../docs/implementation/verification.md)
- [Release status](release-status.md)
