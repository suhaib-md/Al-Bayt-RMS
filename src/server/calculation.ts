import { createHash } from 'node:crypto';
import { AppError } from './errors.js';
import { allocateLargestRemainder, cumulativeShare, MoneyError, roundDivide, toPaise, type Tie } from '../shared/money.js';
import type { BillCalculation, BillTotals, CalculatedGroup, CalculatedLine, CreditAmounts, FinancialBasis, SplitResult, TaxSummaryRow } from '../shared/billing-contracts.js';

/**
 * AB-CALC-1, the development rule set (DEC-04 and Q31 are open; nothing here is accountant-approved):
 * 1. Each line part (item, paid extra, item charge) is unit price × quantity in paise. Order charges are their own lines.
 * 2. One whole-bill discount (fixed paise, or basis points of the discountable amount rounded with the tie rule) is shared
 *    over discountable parts — items and paid extras, never explicit charges — in proportion to their amount, by largest
 *    remainder with ties to the earlier part.
 * 3. Tax is worked out per line for each tax profile. Exclusive prices: each component is taxable × rate, rounded on its own.
 *    Inclusive prices: taxable = discounted price ÷ (1 + total rate), rounded; the tax inside is shared over components
 *    by rate. Inclusive prices are never taxed again.
 * 4. The bill total is the sum of line totals. Final rounding (nearest paisa or nearest rupee, with the tie rule) is a
 *    separate, visible amount and never changes a line or a tax figure.
 */
export const CALCULATION_RULES = 'AB-CALC-1';
export interface TaxProfile { id: string; label: string; components: { label: string; rateBps: number }[] }
export interface PartInput { kind: 'item' | 'modifier' | 'charge'; id: string; name: string; unitPaise: number; profile: TaxProfile }
export interface LineInput { id: string; name: string; quantity: number; parts: PartInput[] }
export interface ChargeInput { id: string; name: string; pricePaise: number; profile: TaxProfile }
export type DiscountInput = { kind: 'fixed'; amountPaise: number; reason: string } | { kind: 'percent'; basisPoints: number; reason: string };
export interface CalculationInput { financial: FinancialBasis; lines: LineInput[]; orderCharges: ChargeInput[]; discount: DiscountInput | null }

const fail = (code: string, message: string) => new AppError(code, 422, message);
function guard<T>(work: () => T): T {
  try { return work(); } catch (error) { if (error instanceof MoneyError) throw fail(error.code, error.message); throw error; }
}
const sum = (values: readonly bigint[]) => values.reduce((a, b) => a + b, 0n);
const profileKey = (profile: TaxProfile) => JSON.stringify([profile.id, profile.label, profile.components.map(c => [c.label, c.rateBps])]);

function checkFinancial(financial: FinancialBasis): asserts financial is FinancialBasis & { priceBasis: 'inclusive' | 'exclusive'; rounding: 'nearest-paise' | 'nearest-rupee'; roundingTie: Tie } {
  if (financial.status === 'pending' || Object.values(financial).includes('pending')) throw fail('TAX_UNCONFIGURED', 'Complete the tax and rounding configuration before bills can be calculated.');
}
function checkProfile(profile: TaxProfile, financial: FinancialBasis) {
  const rates = profile.components.map(c => c.rateBps);
  // Unregistered billing may use a profile with no components (no tax). Registered profiles always name their components.
  if ((!profile.components.length && financial.registration !== 'unregistered') || profile.components.length > 4 || rates.some(rate => !Number.isInteger(rate) || rate < 0 || rate > 10_000) || rates.reduce((a, b) => a + b, 0) > 10_000) throw fail('TAX_PROFILE_INVALID', `Tax profile ${profile.label} is not valid for calculation.`);
  if (financial.registration === 'unregistered' && rates.some(rate => rate > 0)) throw fail('TAX_PROFILE_INVALID', 'Unregistered billing cannot collect tax.');
}

interface WorkingPart { kind: CalculatedLine['parts'][number]['kind']; id: string; name: string; unitPaise: number; quantity: number; gross: bigint; discount: bigint; discountable: boolean; profile: TaxProfile }
interface WorkingLine { id: string; kind: CalculatedLine['kind']; name: string; quantity: number; parts: WorkingPart[] }

/** Tax for one line and profile from its amounts; the only place tax is rounded. */
function groupTax(gross: bigint, discount: bigint, profile: TaxProfile, financial: { priceBasis: 'inclusive' | 'exclusive'; roundingTie: Tie }) {
  const net = gross - discount, rates = profile.components.map(c => BigInt(c.rateBps)), total = sum(rates);
  if (financial.priceBasis === 'exclusive') return { taxable: net, taxes: rates.map(rate => roundDivide(net * rate, 10_000n, financial.roundingTie)) };
  const taxable = roundDivide(net * 10_000n, 10_000n + total, financial.roundingTie);
  return { taxable, taxes: allocateLargestRemainder(net - taxable, total === 0n ? rates.map(() => 0n) : rates) };
}

function finishLine(line: WorkingLine, financial: { priceBasis: 'inclusive' | 'exclusive'; roundingTie: Tie }, taxesFor?: (profile: TaxProfile, gross: bigint, discount: bigint) => bigint[]): CalculatedLine {
  const groups: CalculatedGroup[] = [];
  for (const key of [...new Set(line.parts.map(part => profileKey(part.profile)))]) {
    const parts = line.parts.filter(part => profileKey(part.profile) === key), profile = parts[0].profile;
    const gross = sum(parts.map(p => p.gross)), discount = sum(parts.map(p => p.discount));
    const taxes = taxesFor ? taxesFor(profile, gross, discount) : groupTax(gross, discount, profile, financial).taxes;
    const taxable = financial.priceBasis === 'exclusive' ? gross - discount : gross - discount - sum(taxes);
    groups.push({ profileId: profile.id, profileLabel: profile.label, grossPaise: toPaise(gross), discountPaise: toPaise(discount), taxablePaise: toPaise(taxable), components: profile.components.map((c, i) => ({ label: c.label, rateBps: c.rateBps, taxPaise: toPaise(taxes[i]) })) });
  }
  const tax = groups.reduce((n, g) => n + g.components.reduce((m, c) => m + c.taxPaise, 0), 0), taxable = groups.reduce((n, g) => n + g.taxablePaise, 0);
  return {
    id: line.id, kind: line.kind, name: line.name, quantity: line.quantity, groups,
    parts: line.parts.map(p => ({ kind: p.kind, id: p.id, name: p.name, unitPaise: p.unitPaise, quantity: p.quantity, grossPaise: toPaise(p.gross), discountPaise: toPaise(p.discount), profileId: p.profile.id })),
    grossPaise: toPaise(sum(line.parts.map(p => p.gross))), discountPaise: toPaise(sum(line.parts.map(p => p.discount))), taxablePaise: taxable, taxPaise: tax, totalPaise: toPaise(BigInt(taxable) + BigInt(tax)),
  };
}

function summarise(lines: CalculatedLine[], financial: { rounding: 'nearest-paise' | 'nearest-rupee'; roundingTie: Tie }): { taxSummary: TaxSummaryRow[]; totals: BillTotals } {
  const rows = new Map<string, TaxSummaryRow>();
  for (const group of lines.flatMap(line => line.groups)) for (const component of group.components) {
    const key = JSON.stringify([group.profileId, group.profileLabel, component.label, component.rateBps]), row = rows.get(key);
    if (row) { row.taxablePaise += group.taxablePaise; row.taxPaise += component.taxPaise; }
    else rows.set(key, { profileId: group.profileId, profileLabel: group.profileLabel, componentLabel: component.label, rateBps: component.rateBps, taxablePaise: group.taxablePaise, taxPaise: component.taxPaise });
  }
  const total = (key: 'grossPaise' | 'discountPaise' | 'taxablePaise' | 'taxPaise' | 'totalPaise') => toPaise(sum(lines.map(line => BigInt(line[key]))));
  const unrounded = total('totalPaise'), payable = financial.rounding === 'nearest-rupee' ? toPaise(roundDivide(BigInt(unrounded), 100n, financial.roundingTie) * 100n) : unrounded;
  for (const row of rows.values()) { toPaise(BigInt(row.taxablePaise)); toPaise(BigInt(row.taxPaise)); }
  return { taxSummary: [...rows.values()], totals: { grossPaise: total('grossPaise'), discountPaise: total('discountPaise'), taxablePaise: total('taxablePaise'), taxPaise: total('taxPaise'), unroundedPaise: unrounded, roundingPaise: payable - unrounded, payablePaise: payable } };
}

export function calculateBill(input: CalculationInput): BillCalculation {
  return guard(() => {
    const financial = input.financial; checkFinancial(financial);
    if (!input.lines.length || input.lines.length > 100 || input.orderCharges.length > 100) throw fail('INVALID_LINE', 'A bill needs between 1 and 100 item lines.');
    const lines: WorkingLine[] = [], seen = new Set<string>();
    for (const line of input.lines) {
      if (seen.has(line.id) || line.id.startsWith('charge:') || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 999 || !line.parts.length || line.parts.length > 60) throw fail('INVALID_LINE', `Line ${line.name} has an invalid identity, quantity or price.`);
      seen.add(line.id);
      lines.push({ id: line.id, kind: 'item', name: line.name, quantity: line.quantity, parts: line.parts.map(part => {
        if (!Number.isSafeInteger(part.unitPaise) || part.unitPaise < 0) throw fail('INVALID_LINE', `Line ${line.name} has an invalid identity, quantity or price.`);
        checkProfile(part.profile, financial); toPaise(BigInt(part.unitPaise));
        const gross = BigInt(part.unitPaise) * BigInt(line.quantity); toPaise(gross);
        return { kind: part.kind, id: part.id, name: part.name, unitPaise: part.unitPaise, quantity: line.quantity, gross, discount: 0n, discountable: part.kind !== 'charge', profile: part.profile };
      }) });
    }
    for (const charge of input.orderCharges) {
      const id = 'charge:' + charge.id;
      if (seen.has(id) || !Number.isSafeInteger(charge.pricePaise) || charge.pricePaise < 0) throw fail('INVALID_LINE', `Charge ${charge.name} has an invalid identity or amount.`);
      seen.add(id); checkProfile(charge.profile, financial); toPaise(BigInt(charge.pricePaise));
      lines.push({ id, kind: 'order-charge', name: charge.name, quantity: 1, parts: [{ kind: 'charge', id: charge.id, name: charge.name, unitPaise: charge.pricePaise, quantity: 1, gross: BigInt(charge.pricePaise), discount: 0n, discountable: false, profile: charge.profile }] });
    }
    for (const line of lines) toPaise(sum(line.parts.map(p => p.gross)));
    toPaise(sum(lines.flatMap(line => line.parts.map(p => p.gross))));

    const eligible = lines.flatMap(line => line.parts.filter(part => part.discountable)), eligibleTotal = sum(eligible.map(p => p.gross));
    let discount: BillCalculation['discount'] = null;
    if (input.discount) {
      const request = input.discount;
      if (request.reason.trim().length < 3 || request.reason.length > 500) throw fail('INVALID_DISCOUNT', 'Give a reason for the discount.');
      const amount = request.kind === 'fixed'
        ? (Number.isSafeInteger(request.amountPaise) && request.amountPaise >= 1 ? BigInt(request.amountPaise) : -1n)
        : (Number.isInteger(request.basisPoints) && request.basisPoints >= 1 && request.basisPoints <= 10_000 ? roundDivide(eligibleTotal * BigInt(request.basisPoints), 10_000n, financial.roundingTie) : -1n);
      if (amount < 0n) throw fail('INVALID_DISCOUNT', 'Enter a fixed discount of at least 0.01, or a percentage between 0.01% and 100%.');
      if (amount === 0n) throw fail('INVALID_DISCOUNT', 'This discount rounds to nothing on the discountable amount.');
      if (amount > eligibleTotal) throw fail('DISCOUNT_EXCEEDS_ELIGIBLE', 'The discount is larger than the discountable amount. Explicit charges cannot be discounted.');
      allocateLargestRemainder(amount, eligible.map(p => p.gross)).forEach((share, i) => { eligible[i].discount = share; });
      discount = { kind: request.kind, value: request.kind === 'fixed' ? request.amountPaise : request.basisPoints, reason: request.reason.trim(), eligiblePaise: toPaise(eligibleTotal), amountPaise: toPaise(amount) };
    }
    const calculated = lines.map(line => finishLine(line, financial));
    const token = createHash('sha256').update(JSON.stringify({
      rules: CALCULATION_RULES, financial: [financial.status, financial.registration, financial.priceBasis, financial.rounding, financial.roundingTie],
      lines: input.lines.map(line => [line.id, line.quantity, line.parts.map(p => [p.kind, p.id, p.unitPaise, profileKey(p.profile)])]),
      charges: input.orderCharges.map(c => [c.id, c.pricePaise, profileKey(c.profile)]), discount: discount && [discount.kind, discount.value, discount.reason],
    })).digest('hex');
    return { rules: CALCULATION_RULES, token, origin: financial.status === 'approved' ? 'configured' : 'test', financial: { ...financial }, discount, lines: calculated, ...summarise(calculated, financial) };
  });
}

/**
 * Item-quantity split of a calculated draft (BIL-11). Original allocations are kept: each line's discount and tax are shared
 * over the children by quantity with largest remainder, so children add up to the original exactly. Only final rounding is
 * applied again, per child, as its own visible amount.
 */
export function splitBill(calculation: BillCalculation, plan: { id: string; lines: { lineId: string; quantity: number }[] }[]): SplitResult {
  return guard(() => {
    const invalid = (message: string) => fail('ALLOCATION_INVALID', message);
    if (plan.length < 2 || plan.length > 20) throw invalid('A split needs between 2 and 20 bills.');
    if (new Set(plan.map(child => child.id)).size !== plan.length || plan.some(child => !/^[A-Za-z0-9._-]{1,64}$/.test(child.id))) throw invalid('Each bill in a split needs its own name.');
    const placed = new Map<string, number>();
    for (const child of plan) {
      if (!child.lines.length || new Set(child.lines.map(l => l.lineId)).size !== child.lines.length) throw invalid('Each bill needs at least one line, listed once.');
      for (const entry of child.lines) {
        const line = calculation.lines.find(l => l.id === entry.lineId);
        if (!line || !Number.isInteger(entry.quantity) || entry.quantity < 1) throw invalid('Use whole quantities of lines on this draft.');
        placed.set(line.id, (placed.get(line.id) ?? 0) + entry.quantity);
      }
    }
    if (calculation.lines.some(line => placed.get(line.id) !== line.quantity) || placed.size !== calculation.lines.length) throw invalid('Every quantity on the draft must be placed on exactly one bill.');
    const financial = calculation.financial as FinancialBasis & { priceBasis: 'inclusive' | 'exclusive'; rounding: 'nearest-paise' | 'nearest-rupee'; roundingTie: Tie };
    const childLines = new Map<string, CalculatedLine[]>(plan.map(child => [child.id, []]));
    for (const line of calculation.lines) {
      const holders = plan.flatMap(child => child.lines.filter(l => l.lineId === line.id).map(l => ({ child: child.id, quantity: l.quantity })));
      const weights = holders.map(h => BigInt(h.quantity));
      const discounts = line.parts.map(part => allocateLargestRemainder(BigInt(part.discountPaise), weights));
      const taxes = line.groups.map(group => group.components.map(c => allocateLargestRemainder(BigInt(c.taxPaise), weights)));
      holders.forEach((holder, h) => {
        const working: WorkingLine = { id: line.id, kind: line.kind, name: line.name, quantity: holder.quantity, parts: line.parts.map((part, p) => ({ kind: part.kind, id: part.id, name: part.name, unitPaise: part.unitPaise, quantity: holder.quantity, gross: BigInt(part.unitPaise) * BigInt(holder.quantity), discount: discounts[p][h], discountable: part.kind !== 'charge', profile: profileOf(line, part.profileId) })) };
        childLines.get(holder.child)!.push(finishLine(working, financial, profile => taxes[line.groups.findIndex(g => profileKey(profileOf(line, g.profileId)) === profileKey(profile))].map(shares => shares[h])));
      });
    }
    return { rules: CALCULATION_RULES, parentToken: calculation.token, children: plan.map(child => { const lines = childLines.get(child.id)!; return { id: child.id, lines, ...summarise(lines, financial) }; }) };
  });
}
// Within one accepted line every part's profile with a given id comes from the same settings snapshot.
function profileOf(line: CalculatedLine, profileId: string): TaxProfile {
  const group = line.groups.find(g => g.profileId === profileId)!;
  return { id: group.profileId, label: group.profileLabel, components: group.components.map(c => ({ label: c.label, rateBps: c.rateBps })) };
}

/**
 * Amounts for crediting `quantity` more units of an issued line after `alreadyCredited` units. Successive credits use
 * cumulative shares, so crediting every unit returns exactly the original line, never more (BIL-14).
 */
export function creditLine(calculation: BillCalculation, lineId: string, alreadyCredited: number, quantity: number): CreditAmounts {
  return guard(() => {
    const line = calculation.lines.find(l => l.id === lineId);
    if (!line || !Number.isInteger(alreadyCredited) || !Number.isInteger(quantity) || alreadyCredited < 0 || quantity < 1 || alreadyCredited + quantity > line.quantity) throw fail('CREDIT_EXCEEDS_REMAINING', 'Credit only quantities that remain on the original line.');
    const slice = (total: number) => cumulativeShare(BigInt(total), alreadyCredited + quantity, line.quantity) - cumulativeShare(BigInt(total), alreadyCredited, line.quantity);
    let gross = 0n, discount = 0n, taxable = 0n;
    // Each tax profile is shared on its own so the credited tax always belongs to a credited taxable amount.
    const groups = line.groups.map(group => {
      const groupGross = slice(group.grossPaise), groupDiscount = slice(group.discountPaise), components = group.components.map(c => ({ label: c.label, rateBps: c.rateBps, taxPaise: toPaise(slice(c.taxPaise)) }));
      const groupTaxable = groupGross - groupDiscount - (calculation.financial.priceBasis === 'exclusive' ? 0n : BigInt(components.reduce((n, c) => n + c.taxPaise, 0)));
      gross += groupGross; discount += groupDiscount; taxable += groupTaxable;
      return { profileId: group.profileId, profileLabel: group.profileLabel, taxablePaise: toPaise(groupTaxable), components };
    });
    const components = groups.flatMap(group => group.components.map(c => ({ profileId: group.profileId, ...c }))), tax = components.reduce((n, c) => n + c.taxPaise, 0);
    return { lineId, quantity, grossPaise: toPaise(gross), discountPaise: toPaise(discount), taxablePaise: toPaise(taxable), taxPaise: tax, totalPaise: toPaise(taxable + BigInt(tax)), components, groups };
  });
}
