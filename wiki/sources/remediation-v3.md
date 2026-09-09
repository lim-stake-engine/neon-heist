# Neon Heist remediation package 3.0

The remediation package audits commit
`d1787c3026aad32a786b36bea8f5ccfdc800ffc6` and explicitly rejects the prior
release-candidate and 79/100 art claims. It is evidence and specification input,
not proof that the game has been corrected.

The package is preserved byte-for-byte under
[`docs/source/remediation-v3/`](../../docs/source/remediation-v3/). Its manifest,
main remediation specification, portable visual contract, 56-scenario acceptance
matrix, five TypeScript regression tests, three Python integrity probes, A/B/C
target references, and rejected captures were all inspected during ingest.

The authoritative remediation order is R0 through R5. Current acceptance state
is maintained only in [Release status](../release-status.md); source CSV rows remain
`NOT_RUN` because the raw snapshot is immutable.

Contradiction resolved: older repository pages described a locally verified RC.
For all work after this ingest, the remediation package's rejection record takes
precedence over those obsolete local status claims. TZ 2.0 remains authoritative
for the underlying game rules where the remediation package does not amend them.

## Sources and evidence

- [Package README](../../docs/source/remediation-v3/README.md)
- [Remediation specification](../../docs/source/remediation-v3/Neon_Heist_Remediation_TZ.md)
- [Visual contract](../../docs/source/remediation-v3/contracts/visual-contract.json)
- [Acceptance matrix](../../docs/source/remediation-v3/contracts/acceptance.csv)
- [Audit summary](../../docs/source/remediation-v3/evidence/audit-summary.json)
- [Package manifest](../../docs/source/remediation-v3/manifest.sha256)
