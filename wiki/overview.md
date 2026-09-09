# Project overview

Neon Heist is a 5×4 fixed-line slot client and offline math implementation based
on TZ 2.0. It is undergoing the R0–R5 repair program defined by remediation
package 3.0; it is not currently a release candidate. The implementation
separates game rules, wire contracts, recovery, deterministic replay, browser
presentation, and independent catalog validation.

The application supports a production path that consumes authoritative Engine
responses and an isolated fixture path for deterministic local QA. Fixture mode
is visibly labelled, contains synthetic outcomes, and must not be treated as live
integration evidence.

The durable product map is:

- [Game rules](game-rules.md) for what a round means;
- [Architecture](architecture.md) for where responsibilities live;
- [RGS and recovery](rgs-and-recovery.md) for network authority and ambiguity;
- [Math and validation](math-and-validation.md) for catalog construction;
- [Art, audio, and UX](art-audio-ux.md) for presentation behavior;
- [Release status](release-status.md) for the current acceptance boundary.

## Sources and evidence

- [TZ 2.0 source page](sources/neon-heist-tz-v2.md)
- [Remediation 3.0 source page](sources/remediation-v3.md)
- [Repository README](../README.md)
- [Implementation decisions](../docs/implementation/decisions.md)
