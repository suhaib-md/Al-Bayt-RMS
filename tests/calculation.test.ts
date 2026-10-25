import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allocateLargestRemainder, cumulativeShare, equalShares, formatPaise, MAX_PAISE, parsePaise, roundDivide, toPaise } from '../src/shared/money.js';
import { CALCULATION_RULES, calculateBill, creditLine, splitBill } from '../src/server/calculation.js';
import { fixtureInput, fixtureProfile, fixtures, type FinancialFixture } from './helpers/financial-fixtures.js';
import type { BillCalculation } from '../src/shared/billing-contracts.js';

type Fixture = FinancialFixture;
const profile = fixtureProfile, input = fixtureInput;
const totals = (c: BillCalculation) => [c.totals.grossPaise, c.totals.discountPaise, c.totals.taxablePaise, c.totals.taxPaise, c.totals.unroundedPaise, c.totals.roundingPaise, c.totals.payablePaise];
const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected;
const byCase = (id: string) => fixtures.cases.find(f => f.id === id)!;

test('money primitives round, share and format paise exactly without floating point', () => {
  assert.equal(roundDivide(5n, 2n, 'half-up'), 3n); assert.equal(roundDivide(5n, 2n, 'half-even'), 2n); assert.equal(roundDivide(7n, 2n, 'half-even'), 4n);
  assert.equal(roundDivide(10n, 3n, 'half-up'), 3n); assert.equal(roundDivide(20n, 3n, 'half-even'), 7n); assert.equal(roundDivide(0n, 9n, 'half-up'), 0n);
  assert.throws(() => roundDivide(-1n, 2n, 'half-up'), /non-negative/);
  assert.deepEqual(allocateLargestRemainder(1n, [100n, 100n, 100n]), [1n, 0n, 0n]);
  assert.deepEqual(allocateLargestRemainder(101n, [335n, 670n]), [34n, 67n]);
  assert.deepEqual(allocateLargestRemainder(0n, [0n, 0n]), [0n, 0n]);
  assert.throws(() => allocateLargestRemainder(1n, [0n, 0n]), /nothing to allocate/);
  assert.deepEqual(equalShares(10000, 3), [3334, 3333, 3333]); assert.deepEqual(equalShares(2, 3), [1, 1, 0]);
  assert.deepEqual([1, 2, 3].map(units => cumulativeShare(1450n, units, 3)), [483n, 966n, 1450n]);
  assert.equal(formatPaise(18900), '189.00'); assert.equal(formatPaise(-49), '-0.49'); assert.equal(formatPaise(5), '0.05'); assert.equal(formatPaise(0), '0.00');
  for (const value of [0, 1, 99, 100, 18949, MAX_PAISE]) assert.equal(parsePaise(formatPaise(value)), value);
  assert.throws(() => parsePaise('1.005'), /two decimal/); assert.throws(() => parsePaise('1e3'), /two decimal/); assert.throws(() => parsePaise('-1.00'), /two decimal/);
  assert.equal(toPaise(BigInt(MAX_PAISE)), MAX_PAISE); assert.throws(() => toPaise(BigInt(MAX_PAISE) + 1n), code('AMOUNT_LIMIT')); assert.throws(() => toPaise(-BigInt(MAX_PAISE) - 1n), code('AMOUNT_LIMIT'));
});

for (const f of fixtures.cases.filter(f => f.type === 'bill')) test(`${f.id}: ${f.title}`, () => {
  const result = calculateBill(input(f)), expect = f.expect as Exclude<Fixture['expect'], number[]>;
  assert.equal(result.rules, CALCULATION_RULES); assert.equal(fixtures.rules, CALCULATION_RULES); assert.equal(result.origin, 'test');
  assert.deepEqual(totals(result), expect!.totals, 'gross, discount, taxable, tax, unrounded, rounding, payable');
  for (const [lineId, total] of Object.entries(expect!.lines ?? {})) assert.equal(result.lines.find(line => line.id === lineId)!.totalPaise, total, `line ${lineId}`);
  for (const [label, paise] of Object.entries(expect!.components ?? {})) assert.equal(result.taxSummary.filter(row => row.componentLabel === label).reduce((sum, row) => sum + row.taxPaise, 0), paise, `component ${label}`);
  // Every view of the same bill reconciles exactly.
  assert.equal(result.lines.reduce((sum, line) => sum + line.totalPaise, 0), result.totals.unroundedPaise);
  assert.equal(result.lines.reduce((sum, line) => sum + line.discountPaise, 0), result.totals.discountPaise);
  assert.equal(result.taxSummary.reduce((sum, row) => sum + row.taxPaise, 0), result.totals.taxPaise);
  assert.equal(result.taxSummary.reduce((sum, row) => sum + row.taxablePaise, 0) / Math.max(1, new Set(result.taxSummary.map(row => row.profileId + row.componentLabel)).size) >= 0, true);
  assert.equal(result.totals.taxablePaise + result.totals.taxPaise, result.totals.unroundedPaise);
  assert.equal(result.totals.unroundedPaise + result.totals.roundingPaise, result.totals.payablePaise);
  for (const line of result.lines) {
    assert.equal(line.taxablePaise + line.taxPaise, line.totalPaise);
    assert.equal(line.groups.reduce((sum, group) => sum + group.components.reduce((n, c) => n + c.taxPaise, 0), 0), line.taxPaise);
    assert.equal(line.parts.reduce((sum, part) => sum + part.discountPaise, 0), line.discountPaise);
  }
  assert.deepEqual(calculateBill(input(f)), result, 'the same inputs always give the same result');
});

for (const f of fixtures.cases.filter(f => f.type === 'reject')) test(`${f.id}: ${f.title}`, () => {
  assert.throws(() => calculateBill(input(f)), code(f.code!));
});

test('calculation refuses inconsistent or unsafe inputs instead of guessing', () => {
  const base = input(byCase('F01'));
  assert.throws(() => calculateBill({ ...base, financial: { ...base.financial, priceBasis: 'pending' } }), code('TAX_UNCONFIGURED'));
  assert.throws(() => calculateBill({ ...base, financial: { ...base.financial, rounding: 'pending' } }), code('TAX_UNCONFIGURED'));
  assert.throws(() => calculateBill({ ...base, financial: { ...base.financial, registration: 'unregistered' } }), code('TAX_PROFILE_INVALID'), 'unregistered billing cannot carry a non-zero rate');
  assert.throws(() => calculateBill({ ...base, lines: [{ ...base.lines[0], quantity: 0 }] }), code('INVALID_LINE'));
  assert.throws(() => calculateBill({ ...base, lines: [{ ...base.lines[0], quantity: 1.5 }] }), code('INVALID_LINE'));
  assert.throws(() => calculateBill({ ...base, lines: [{ ...base.lines[0], parts: [{ ...base.lines[0].parts[0], unitPaise: -1 }] }] }), code('INVALID_LINE'));
  assert.throws(() => calculateBill({ ...base, lines: [base.lines[0], base.lines[0]] }), code('INVALID_LINE'), 'line identities are unique');
  assert.throws(() => calculateBill({ ...base, discount: { kind: 'fixed', amountPaise: 0, reason: 'TEST' } }), code('INVALID_DISCOUNT'));
  assert.throws(() => calculateBill({ ...base, discount: { kind: 'fixed', amountPaise: 100, reason: '  ' } }), code('INVALID_DISCOUNT'), 'a discount needs a reason');
  assert.throws(() => calculateBill({ ...base, lines: [] }), code('INVALID_LINE'));
  const rate = { ...base.lines[0].parts[0].profile, components: [{ label: 'TEST', rateBps: 10001 }] };
  assert.throws(() => calculateBill({ ...base, lines: [{ ...base.lines[0], parts: [{ ...base.lines[0].parts[0], profile: rate }] }] }), code('TAX_PROFILE_INVALID'));
  assert.equal(calculateBill({ ...base, financial: { ...base.financial, status: 'approved' } }).origin, 'configured');
});

test('an unregistered restaurant may use a tax profile with no components; registered billing may not', () => {
  const base = input(byCase('F17')), none = { id: 'test-none', label: 'TEST no tax', components: [] };
  const unregistered = calculateBill({ ...base, lines: [{ ...base.lines[0], parts: [{ ...base.lines[0].parts[0], profile: none }] }], orderCharges: [{ ...base.orderCharges[0], profile: none }] });
  assert.deepEqual(totals(unregistered), [26000, 0, 26000, 0, 26000, 0, 26000]); assert.deepEqual(unregistered.taxSummary, []);
  assert.deepEqual(unregistered.lines[0].groups[0].components, []);
  for (const priceBasis of ['inclusive', 'exclusive'] as const) assert.equal(calculateBill({ ...base, financial: { ...base.financial, priceBasis }, lines: [{ ...base.lines[0], parts: [{ ...base.lines[0].parts[0], profile: none }] }], orderCharges: [] }).totals.payablePaise, 25000);
  assert.throws(() => calculateBill({ ...base, financial: { ...base.financial, registration: 'registered' }, lines: [{ ...base.lines[0], parts: [{ ...base.lines[0].parts[0], profile: none }] }] }), code('TAX_PROFILE_INVALID'));
});

test('the calculation token changes with any input that affects money and stays stable otherwise', () => {
  const base = input(byCase('F01')), token = calculateBill(base).token;
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.equal(calculateBill(structuredClone(base)).token, token);
  assert.notEqual(calculateBill({ ...base, discount: { kind: 'percent', basisPoints: 999, reason: 'TEST fixture discount' } }).token, token);
  assert.notEqual(calculateBill({ ...base, lines: [{ ...base.lines[0], quantity: 2 }, base.lines[1]] }).token, token);
  assert.notEqual(calculateBill({ ...base, financial: { ...base.financial, roundingTie: 'half-even' } }).token, token);
});

for (const f of fixtures.cases.filter(f => f.type === 'split')) test(`${f.id}: ${f.title}`, () => {
  const original = calculateBill(input(f)), result = splitBill(original, f.split!.map(([id, lines]) => ({ id, lines: lines.map(([lineId, quantity]) => ({ lineId, quantity })) })));
  for (const [id, payable] of Object.entries((f.expect as { children: Record<string, number> }).children)) assert.equal(result.children.find(child => child.id === id)!.totals.payablePaise, payable, `child ${id}`);
  // Nothing is lost or invented: every amount of the original reappears exactly once.
  for (const key of ['grossPaise', 'discountPaise', 'taxablePaise', 'taxPaise', 'unroundedPaise'] as const) assert.equal(result.children.reduce((sum, child) => sum + child.totals[key], 0), original.totals[key], key);
  for (const line of original.lines) assert.equal(result.children.flatMap(child => child.lines).filter(l => l.id === line.id).reduce((sum, l) => sum + l.quantity, 0), line.quantity);
  assert.deepEqual(splitBill(original, f.split!.map(([id, lines]) => ({ id, lines: lines.map(([lineId, quantity]) => ({ lineId, quantity })) }))), result, 'the same split is reproducible');
});

test('a split must place every chargeable quantity exactly once', () => {
  const original = calculateBill(input(byCase('F26')));
  const plan = (children: [string, [string, number][]][]) => children.map(([id, lines]) => ({ id, lines: lines.map(([lineId, quantity]) => ({ lineId, quantity })) }));
  assert.throws(() => splitBill(original, plan([['x', [['a', 2], ['charge:pack', 1]]], ['y', [['a', 2]]]])), code('ALLOCATION_INVALID'), 'over-allocation');
  assert.throws(() => splitBill(original, plan([['x', [['a', 1], ['charge:pack', 1]]], ['y', [['a', 1]]]])), code('ALLOCATION_INVALID'), 'a unit left out');
  assert.throws(() => splitBill(original, plan([['x', [['a', 3]]], ['y', [['charge:other', 1]]]])), code('ALLOCATION_INVALID'), 'unknown line');
  assert.throws(() => splitBill(original, plan([['x', [['a', 3], ['charge:pack', 1]]]])), code('ALLOCATION_INVALID'), 'a split needs at least two bills');
  assert.throws(() => splitBill(original, plan([['x', [['a', 3], ['charge:pack', 1]]], ['y', []]])), code('ALLOCATION_INVALID'), 'an empty bill');
  assert.throws(() => splitBill(original, plan([['x', [['a', 0], ['a', 3], ['charge:pack', 1]]], ['y', [['a', 0]]]])), code('ALLOCATION_INVALID'), 'zero quantities');
  assert.throws(() => splitBill(original, plan([['x', [['a', 1], ['charge:pack', 1]]], ['x', [['a', 2]]]])), code('ALLOCATION_INVALID'), 'duplicate bill identity');
  assert.throws(() => splitBill(original, plan([['x', [['a', 1], ['charge:pack', 1]]], ['y', [['a', 1], ['a', 1]]]])), code('ALLOCATION_INVALID'), 'a line listed twice in one bill');
});

test('splits keep original allocations and apply final rounding to each bill explicitly', () => {
  const f = byCase('F26'), base = input(f), rounded = calculateBill({ ...base, financial: { ...base.financial, rounding: 'nearest-rupee' } });
  const result = splitBill(rounded, [{ id: 'x', lines: [{ lineId: 'a', quantity: 1 }, { lineId: 'charge:pack', quantity: 1 }] }, { id: 'y', lines: [{ lineId: 'a', quantity: 2 }] }]);
  for (const child of result.children) { assert.equal(child.totals.payablePaise % 100, 0); assert.equal(child.totals.unroundedPaise + child.totals.roundingPaise, child.totals.payablePaise); }
  assert.equal(result.children.reduce((sum, child) => sum + child.totals.discountPaise, 0), rounded.totals.discountPaise, 'the bill-level discount is not recalculated');
});

for (const f of fixtures.cases.filter(f => f.type === 'credit')) test(`${f.id}: ${f.title}`, () => {
  const original = calculateBill(input(f)); let credited = 0, sum = 0;
  for (const [quantity, expected] of f.credits!) {
    if (typeof expected === 'string') { assert.throws(() => creditLine(original, 'a', credited, quantity), code(expected)); continue; }
    const credit = creditLine(original, 'a', credited, quantity);
    assert.equal(credit.totalPaise, expected); assert.equal(credit.taxablePaise + credit.taxPaise, credit.totalPaise);
    credited += quantity; sum += credit.totalPaise;
  }
  if (credited === original.lines[0].quantity) assert.equal(sum, original.lines[0].totalPaise, 'full credit equals the original line exactly');
  assert.throws(() => creditLine(original, 'missing', 0, 1), code('CREDIT_EXCEEDS_REMAINING'));
  assert.throws(() => creditLine(original, 'a', 0, 0), code('CREDIT_EXCEEDS_REMAINING'));
});

test(`F10: ${byCase('F10').title}`, () => {
  const f = byCase('F10');
  assert.deepEqual(equalShares(f.totalPaise!, f.count!), f.expect);
  for (const [total, count] of [[1, 3], [0, 2], [99999, 7], [MAX_PAISE, 9]]) { const shares = equalShares(total, count); assert.equal(shares.reduce((a, b) => a + b, 0), total); assert(Math.max(...shares) - Math.min(...shares) <= 1); }
  assert.throws(() => equalShares(100, 0), code('INVALID_SHARES')); assert.throws(() => equalShares(100, 101), code('INVALID_SHARES'));
});

test('many small mixed lines reconcile exactly under every tie and price basis', () => {
  const profiles = ['zero', 'five', 'split-five', 'eighteen'];
  for (const priceBasis of ['exclusive', 'inclusive'] as const) for (const roundingTie of ['half-up', 'half-even'] as const) for (const rounding of ['nearest-paise', 'nearest-rupee'] as const) {
    let seed = 7;
    const next = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    const lines = Array.from({ length: 40 }, (_, i) => ({ id: `l${String(i).padStart(2, '0')}`, name: 'TEST', quantity: 1 + next(5), parts: [{ kind: 'item' as const, id: `l${i}-item`, name: 'TEST', unitPaise: 1 + next(997), profile: profile(profiles[next(4)]) }, { kind: 'modifier' as const, id: `l${i}-extra`, name: 'TEST', unitPaise: next(3), profile: profile(profiles[next(4)]) }] }));
    const calc = calculateBill({ financial: { status: 'test', registration: 'registered', priceBasis, rounding, roundingTie }, lines, orderCharges: [{ id: 'pack', name: 'TEST', pricePaise: 7, profile: profile('eighteen') }], discount: { kind: 'percent', basisPoints: 333, reason: 'TEST' } });
    assert.equal(calc.lines.reduce((sum, line) => sum + line.totalPaise, 0), calc.totals.unroundedPaise);
    assert.equal(calc.lines.reduce((sum, line) => sum + line.discountPaise, 0), calc.totals.discountPaise);
    assert.equal(calc.taxSummary.reduce((sum, row) => sum + row.taxPaise, 0), calc.totals.taxPaise);
    if (priceBasis === 'inclusive') assert.equal(calc.totals.unroundedPaise, calc.totals.grossPaise - calc.totals.discountPaise, 'inclusive prices are never taxed again');
    if (rounding === 'nearest-rupee') assert.equal(calc.totals.payablePaise % 100, 0);
    const split = splitBill(calc, [{ id: 'x', lines: calc.lines.filter((_, i) => i % 2 === 0).map(line => ({ lineId: line.id, quantity: line.quantity })) }, { id: 'y', lines: calc.lines.filter((_, i) => i % 2 === 1).map(line => ({ lineId: line.id, quantity: line.quantity })) }]);
    for (const key of ['grossPaise', 'discountPaise', 'taxablePaise', 'taxPaise', 'unroundedPaise'] as const) assert.equal(split.children.reduce((sum, child) => sum + child.totals[key], 0), calc.totals[key]);
  }
});
