# Math and validation

The math toolchain is independent of the TypeScript client. Versioned JSON rules
feed a Python evaluator that generates weighted base and bonus catalogs. A second
verification path reads every packaged book, recomputes event legality and
payout, then checks the lookup table and exact weighted RTP.

The local draft contains 100,000 books per mode and deterministic reports for
volatility, hit/zero behavior, 50/100/250-round sessions, and shared natural vs
purchased Blackout scenarios. The browser rules tests also enumerate every
five-vault value state.

These outputs are engineering evidence, not approved production mathematics.
`DRAFT_NOT_FOR_PUBLICATION` remains authoritative until the platform validator
and risk owner approve the catalogs. Current measured results and commands live
in the verification report rather than being copied across multiple wiki pages.

## Sources and evidence

- [Rules configuration](../math/config/rules.v1.json)
- [Independent verifier](../math/verify.py)
- [Verification report](../docs/implementation/verification.md)
- [Release status](release-status.md)

