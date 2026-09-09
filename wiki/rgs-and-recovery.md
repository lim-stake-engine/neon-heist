# RGS and recovery

The Engine remains authoritative for live outcomes and wallet values. Internally
the client uses lowercase mode names, while the HTTP boundary converts them to
the uppercase wire representation required by the current reference contract.

Money is held as `bigint` micro-units. Bet, mode cost, payout, and book payout
multipliers remain distinct concepts; similarly named wire fields are not
converted by guesswork.

Normalization rejects a response when wire mode, amount, cost multiplier,
payout multiplier, payout micro-units, or book lifecycle contradict the original
request or each other. The replay reducer independently recomputes every spin's
semantic result from its raw grid and incoming vault state, and rejects natural
bonus entry without the required base-scatter trigger.

Authentication and replay reads may use bounded safe retries. `play` and `end`
are not blindly retried because an interrupted response may have followed a
successful debit or state transition. After ambiguous play, the controller
authenticates again and reconciles the authoritative active round. Replay uses a
dedicated route and does not expose the live session wallet.

Synthetic fixtures cover active-round resume, reducer idempotence, casing,
timeout/retry, and reconciliation. Live staging validation remains a release
blocker; see [Release status](release-status.md).

## Sources and evidence

- [RGS client](../packages/rgs-client/src/index.ts)
- [Game controller](../packages/game-core/src/index.ts)
- [Contract schemas](../packages/contracts/src/schemas.ts)
- [RGS tests](../tests/rgs-client.test.ts)
- [Controller tests](../tests/controller.test.ts)
- [Audit regression tests](../tests/audit-regressions.test.ts)
