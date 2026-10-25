import { readFileSync } from 'node:fs';
import type { CalculationInput, TaxProfile } from '../../src/server/calculation.js';

export type FixturePart = [kind: 'item' | 'modifier' | 'charge', unitPaise: number, profile: string];
export interface FinancialFixture {
  id: string; type: 'bill' | 'reject' | 'split' | 'shares' | 'credit'; title: string; source: string;
  financial?: Partial<CalculationInput['financial']>; lines?: [string, number, FixturePart[]][]; orderCharges?: [string, number, string][];
  discount?: { kind: 'fixed'; amountPaise: number } | { kind: 'percent'; basisPoints: number }; code?: string;
  split?: [string, [string, number][]][]; totalPaise?: number; count?: number; credits?: [number, number | string][];
  expect?: { totals?: number[]; lines?: Record<string, number>; components?: Record<string, number>; children?: Record<string, number> } | number[];
}
/** Hand-derived development fixtures for AB-CALC-1. Not accountant-approved (DEC-04, Q31). */
export const fixtures = JSON.parse(readFileSync(new URL('../fixtures/financial-cases.json', import.meta.url), 'utf8')) as { rules: string; status: string; profiles: Record<string, { label: string; components: [string, number][] }>; cases: FinancialFixture[] };
export const fixtureProfile = (key: string): TaxProfile => ({ id: 'test-' + key, label: fixtures.profiles[key].label, components: fixtures.profiles[key].components.map(([label, rateBps]) => ({ label, rateBps })) });
export function fixtureInput(f: FinancialFixture): CalculationInput {
  return {
    financial: { status: 'test', registration: 'registered', rounding: 'nearest-paise', roundingTie: 'half-up', priceBasis: 'exclusive', ...f.financial },
    lines: (f.lines ?? []).map(([id, quantity, parts]) => ({ id, name: 'TEST line ' + id, quantity, parts: parts.map(([kind, unitPaise, key], index) => ({ kind, id: `${id}-${kind}-${index}`, name: `TEST ${kind}`, unitPaise, profile: fixtureProfile(key) })) })),
    orderCharges: (f.orderCharges ?? []).map(([id, pricePaise, key]) => ({ id, name: 'TEST charge ' + id, pricePaise, profile: fixtureProfile(key) })),
    discount: f.discount ? { ...f.discount, reason: 'TEST fixture discount' } : null,
  };
}
