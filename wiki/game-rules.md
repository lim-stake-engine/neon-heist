# Game rules

Neon Heist uses five reels, four visible rows, and twenty fixed paylines. Base
wins evaluate from the left. Vault state is represented independently for each
reel; a revealed Key opens its vault and replaces that reel with Wild symbols.

Adjacent open vaults form a Circuit group. The group multiplier is the sum of
its member vault values and applies as one connected circuit; isolated open
vaults retain their own value but are not drawn as a multi-column link.

Blackout is entered by the specified scatter condition or by confirmed purchase
at 100× the base bet. Purchase starts with the same eight-spin bonus entry and
does not fabricate an extra paid entrance spin. Bonus state persists across its
spin sequence, including opened vaults, values, circuit groups, and retriggers.

The round payout cap is 20,000× base bet. Once reached, remaining bonus spins are
forfeited and the UI must state both the cap and the stopped remainder rather
than implying those spins occurred.

Exact tables, transitions, event ordering, and worked examples remain in the
immutable source and the versioned rules configuration.

## Sources and evidence

- [TZ 2.0 synthesis](sources/neon-heist-tz-v2.md)
- [Versioned rules configuration](../math/config/rules.v1.json)
- [Rules implementation](../packages/rules/src/logic.ts)
- [Rules tests](../tests/rules.test.ts)

