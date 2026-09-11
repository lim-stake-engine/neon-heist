import { bookSchema } from "@neon-heist/contracts";
import { CAP_X100, RULES_VERSION, resolveReveal, type RawGrid, type Vaults } from "@neon-heist/rules";

export const initialGrid: RawGrid = [
  ["H1","H3","L3","L2"], ["H2","K","L4","H1"], ["H3","S","H1","L1"], ["H2","K","L2","L3"], ["H1","H4","L1","L4"]
];
export const initialVaults: Vaults = [0,0,0,0,0];
export const fixtureReveal = resolveReveal(initialGrid, initialVaults);
export const fixtureBook = bookSchema.parse({
  id: 9001,
  payoutMultiplier: fixtureReveal.totalPayoutX100,
  events: [
    { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "base", costMultiplier: 1, capX100: CAP_X100 },
    { index: 1, type: "spin_result", phase: "base", spinIndex: 0, rawGrid: initialGrid, vaultBefore: initialVaults, ...fixtureReveal, counters: null },
    { index: 2, type: "round_end", payoutX100: fixtureReveal.totalPayoutX100, stopReason: "complete" }
  ]
});

function makeBaseBook(id: number, rawGrid: RawGrid) {
  const reveal = resolveReveal(rawGrid, initialVaults);
  return bookSchema.parse({ id, payoutMultiplier: reveal.totalPayoutX100, events: [
    { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "base", costMultiplier: 1, capX100: CAP_X100 },
    { index: 1, type: "spin_result", phase: "base", spinIndex: 0, rawGrid, vaultBefore: initialVaults, ...reveal, counters: null },
    { index: 2, type: "round_end", payoutX100: reveal.totalPayoutX100, stopReason: reveal.capReached ? "cap" : "complete" }
  ] });
}

const lossGrid: RawGrid = [
  ["H1","L1","H3","L3"], ["H2","L2","H4","L4"], ["L3","H3","L1","H1"], ["L4","H4","L2","H2"], ["H2","L1","L4","H3"]
];
const smallWinGrid: RawGrid = [
  ["L4","H1","L2","H3"], ["L4","H2","L1","H4"], ["L4","L2","H3","L1"], ["H2","L3","H4","L2"], ["L1","H4","L3","H2"]
];
const secondLossGrid: RawGrid = [
  ["L1","H2","L4","H4"], ["H3","L2","H1","L3"], ["H4","L4","L2","H2"], ["L3","H1","H3","L1"], ["H2","L2","H4","L4"]
];

const neutralGrid: RawGrid = [
  ["H2","L1","L3","H4"], ["L2","H3","L4","H1"], ["H4","L1","H2","L3"], ["L4","H3","L2","H1"], ["H2","L3","H4","L1"]
];
const upgradeGrid: RawGrid = [
  ["H2","L1","L3","H4"], ["L2","K","L4","H1"], ["H4","K","H2","L3"], ["L4","K","L2","H1"], ["H2","L3","H4","L1"]
];
const bonusOpeningGrid: RawGrid = [
  ["H2","H3","H4","L1"], ["H2","L2","L3","L4"], ["H4","L1","H2","L3"], ["L4","H3","L2","H1"], ["H2","L3","H4","L1"]
];
const bonusEvents: unknown[] = [
  { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "bonus", costMultiplier: 100, capX100: CAP_X100 },
  { index: 1, type: "bonus_start", source: "purchase", awarded: 8, vaults: [0,0,2,0,0], bonusScenarioId: "fixture-purchase-9002" }
];
let bonusVaults: Vaults = [0,0,2,0,0];
let bonusTotal = 0;
for (let spin = 1; spin <= 8; spin += 1) {
  const rawGrid = spin === 1 ? bonusOpeningGrid : neutralGrid;
  const reveal = resolveReveal(rawGrid, bonusVaults, bonusTotal);
  bonusEvents.push({ index: bonusEvents.length, type: "spin_result", phase: "bonus", spinIndex: spin, rawGrid, vaultBefore: bonusVaults, ...reveal, counters: { played: spin, awarded: 8, remaining: 8 - spin } });
  bonusVaults = reveal.vaultAfter; bonusTotal = reveal.totalPayoutX100;
}
bonusEvents.push({ index: bonusEvents.length, type: "bonus_end", played: 8, bonusPayoutX100: bonusTotal, reason: "complete" });
bonusEvents.push({ index: bonusEvents.length, type: "round_end", payoutX100: bonusTotal, stopReason: "complete" });
export const fixtureBonusBook = bookSchema.parse({ id: 9002, payoutMultiplier: bonusTotal, events: bonusEvents });

const retriggerGrid: RawGrid = [
  ["S","H1","L2","H3"], ["H2","L2","H3","L4"], ["H4","L1","H2","L3"], ["L4","H3","L2","H1"], ["S","L3","H4","L1"]
];
function makeRetriggerBook() {
  const events: unknown[] = [
    { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "bonus", costMultiplier: 100, capX100: CAP_X100 },
    { index: 1, type: "bonus_start", source: "purchase", awarded: 8, vaults: [0,0,2,0,0], bonusScenarioId: "fixture-retrigger-9005" }
  ];
  let vaults: Vaults = [0,0,2,0,0], total = 0, played = 0, awarded = 8, remaining = 8;
  while (remaining > 0) {
    played += 1; remaining -= 1;
    const rawGrid = played === 1 ? retriggerGrid : neutralGrid;
    const reveal = resolveReveal(rawGrid, vaults, total);
    events.push({ index: events.length, type: "spin_result", phase: "bonus", spinIndex: played, rawGrid, vaultBefore: vaults, ...reveal, counters: { played, awarded, remaining } });
    vaults = reveal.vaultAfter; total = reveal.totalPayoutX100;
    if (played === 1) {
      awarded += 2; remaining += 2;
      events.push({ index: events.length, type: "bonus_extend", scatterCount: 2, added: 2, awardedAfter: awarded, remainingAfter: remaining });
    }
  }
  events.push({ index: events.length, type: "bonus_end", played, bonusPayoutX100: total, reason: "complete" });
  events.push({ index: events.length, type: "round_end", payoutX100: total, stopReason: "complete" });
  return bookSchema.parse({ id: 9005, payoutMultiplier: total, events });
}
export const fixtureRetriggerBook = makeRetriggerBook();

function naturalGrid(scatterCount: 3 | 4 | 5): RawGrid {
  return neutralGrid.map((column, col) => col < scatterCount ? ["S", ...column.slice(1)] : [...column]) as unknown as RawGrid;
}
function makeNaturalBook(id: number, scatterCount: 3 | 4 | 5) {
  const rawGrid = naturalGrid(scatterCount), awarded = ({ 3: 8, 4: 10, 5: 12 } as const)[scatterCount];
  const base = resolveReveal(rawGrid, initialVaults);
  const events: unknown[] = [
    { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "base", costMultiplier: 1, capX100: CAP_X100 },
    { index: 1, type: "spin_result", phase: "base", spinIndex: 0, rawGrid, vaultBefore: initialVaults, ...base, counters: null },
    { index: 2, type: "bonus_start", source: "scatter", awarded, vaults: [0,0,2,0,0], bonusScenarioId: `fixture-natural${scatterCount}-${id}` }
  ];
  let vaults: Vaults = [0,0,2,0,0], total = base.totalPayoutX100, played = 0;
  while (played < awarded) {
    played += 1; const reveal = resolveReveal(neutralGrid, vaults, total);
    events.push({ index: events.length, type: "spin_result", phase: "bonus", spinIndex: played, rawGrid: neutralGrid, vaultBefore: vaults, ...reveal, counters: { played, awarded, remaining: awarded - played } });
    vaults = reveal.vaultAfter; total = reveal.totalPayoutX100;
  }
  events.push({ index: events.length, type: "bonus_end", played, bonusPayoutX100: total - base.totalPayoutX100, reason: "complete" });
  events.push({ index: events.length, type: "round_end", payoutX100: total, stopReason: "complete" });
  return bookSchema.parse({ id, payoutMultiplier: total, events });
}
export const fixtureNaturalThreeBook = makeNaturalBook(9105, 3);
export const fixtureNaturalFourBook = makeNaturalBook(9107, 4);
export const fixtureNaturalFiveBook = makeNaturalBook(9108, 5);
export const demoBaseBooks = [
  makeBaseBook(9101, lossGrid), makeBaseBook(9102, smallWinGrid), fixtureBook,
  makeBaseBook(9103, secondLossGrid), makeBaseBook(9104, lossGrid), makeBaseBook(9106, lossGrid),
  fixtureNaturalThreeBook
] as const;

function makeMergeBook() {
  const events: unknown[] = [
    { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "bonus", costMultiplier: 100, capX100: CAP_X100 },
    { index: 1, type: "bonus_start", source: "purchase", awarded: 8, vaults: [0,0,2,0,0], bonusScenarioId: "fixture-merge-9003" }
  ];
  let vaults: Vaults = [0,0,2,0,0], total = 0;
  for (let spin = 1; spin <= 8; spin += 1) {
    const rawGrid = spin === 1 ? initialGrid : spin === 2 ? upgradeGrid : neutralGrid; const reveal = resolveReveal(rawGrid, vaults, total);
    events.push({ index: events.length, type: "spin_result", phase: "bonus", spinIndex: spin, rawGrid, vaultBefore: vaults, ...reveal, counters: { played: spin, awarded: 8, remaining: 8 - spin } });
    vaults = reveal.vaultAfter; total = reveal.totalPayoutX100;
  }
  events.push({ index: events.length, type: "bonus_end", played: 8, bonusPayoutX100: total, reason: "complete" });
  events.push({ index: events.length, type: "round_end", payoutX100: total, stopReason: "complete" });
  return bookSchema.parse({ id: 9003, payoutMultiplier: total, events });
}
export const fixtureMergeBook = makeMergeBook();

function makeCapBook() {
  const events: unknown[] = [
    { index: 0, type: "round_start", schemaVersion: 1, rulesVersion: RULES_VERSION, mathVersion: "fixture-v1", mode: "bonus", costMultiplier: 100, capX100: CAP_X100 },
    { index: 1, type: "bonus_start", source: "purchase", awarded: 8, vaults: [0,0,2,0,0], bonusScenarioId: "fixture-cap-9004" }
  ];
  let vaults: Vaults = [0,0,2,0,0], total = 0, played = 0, remaining = 8;
  while (total < CAP_X100 && remaining > 0) {
    played += 1; remaining -= 1;
    const rawGrid: RawGrid = (["H1","H2","H3","H4","L1"] as const).map((symbol) => [played <= 4 ? "K" : symbol,"H2","L3","L4"]) as unknown as RawGrid;
    const reveal = resolveReveal(rawGrid, vaults, total);
    events.push({ index: events.length, type: "spin_result", phase: "bonus", spinIndex: played, rawGrid, vaultBefore: vaults, ...reveal, counters: { played, awarded: 8, remaining } });
    vaults = reveal.vaultAfter; total = reveal.totalPayoutX100;
  }
  if (total !== CAP_X100) throw new Error("fixture cap was not reached");
  events.push({ index: events.length, type: "cap_reached", totalPayoutX100: CAP_X100, forfeitedSpins: remaining });
  events.push({ index: events.length, type: "bonus_end", played, bonusPayoutX100: total, reason: "cap" });
  events.push({ index: events.length, type: "round_end", payoutX100: total, stopReason: "cap" });
  return bookSchema.parse({ id: 9004, payoutMultiplier: total, events });
}
export const fixtureCapBook = makeCapBook();
