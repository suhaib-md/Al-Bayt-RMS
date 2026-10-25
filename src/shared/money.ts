// Exact money: integer paise, BigInt intermediates, and one place where rounding happens.
export type Tie = 'half-up' | 'half-even';
/** Largest amount accepted for any line, charge, document or share: INR 1,00,00,000.00. */
export const MAX_PAISE = 1_000_000_000;
export class MoneyError extends Error { constructor(public code: string, message: string) { super(message); } }

/** numerator ÷ denominator rounded to an integer with the configured tie rule. Inputs are non-negative. */
export function roundDivide(numerator: bigint, denominator: bigint, tie: Tie): bigint {
  if (numerator < 0n || denominator <= 0n) throw new MoneyError('INVALID_AMOUNT', 'Rounding needs a non-negative amount and a positive divisor.');
  const quotient = numerator / denominator, twice = (numerator % denominator) * 2n;
  if (twice > denominator || (twice === denominator && (tie === 'half-up' || quotient % 2n === 1n))) return quotient + 1n;
  return quotient;
}

/** Shares a total in proportion to weights: floors first, then one paisa each by largest remainder, ties to the earlier entry. */
export function allocateLargestRemainder(total: bigint, weights: readonly bigint[]): bigint[] {
  const sum = weights.reduce((a, b) => a + b, 0n);
  if (total < 0n || weights.some(weight => weight < 0n)) throw new MoneyError('INVALID_AMOUNT', 'Amounts to share must be non-negative.');
  if (sum === 0n) { if (total === 0n) return weights.map(() => 0n); throw new MoneyError('INVALID_AMOUNT', 'There is nothing to allocate this amount against.'); }
  const shares = weights.map(weight => (total * weight) / sum);
  let left = total - shares.reduce((a, b) => a + b, 0n);
  const order = weights.map((weight, index) => ({ index, remainder: (total * weight) % sum })).sort((a, b) => (a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1));
  for (const { index } of order) { if (left === 0n) break; shares[index] += 1n; left -= 1n; }
  return shares;
}

/** The part of a total that belongs to the first `units` of `of` units. Successive slices always add up to the total exactly. */
export function cumulativeShare(total: bigint, units: number, of: number): bigint {
  if (!Number.isInteger(units) || !Number.isInteger(of) || of < 1 || units < 0 || units > of) throw new MoneyError('INVALID_AMOUNT', 'Units must be within the original quantity.');
  return units === of ? total : (total * BigInt(units)) / BigInt(of);
}

/** Equal shares of a payment; earlier shares carry the extra paise. */
export function equalShares(totalPaise: number, count: number): number[] {
  if (!Number.isInteger(count) || count < 1 || count > 100) throw new MoneyError('INVALID_SHARES', 'Choose between 1 and 100 equal shares.');
  if (!Number.isSafeInteger(totalPaise) || totalPaise < 0 || totalPaise > MAX_PAISE) throw new MoneyError('AMOUNT_LIMIT', 'The amount is outside the supported range.');
  return allocateLargestRemainder(BigInt(totalPaise), Array.from({ length: count }, () => 1n)).map(Number);
}

export function toPaise(value: bigint): number {
  if (value > BigInt(MAX_PAISE) || value < -BigInt(MAX_PAISE)) throw new MoneyError('AMOUNT_LIMIT', 'This amount is larger than INR 1,00,00,000.00, the most the system supports.');
  return Number(value);
}
export function formatPaise(paise: number): string {
  const sign = paise < 0 ? '-' : '', absolute = Math.abs(paise);
  return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
}
export function parsePaise(text: string): number {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(text.trim())) throw new MoneyError('INVALID_AMOUNT', 'Enter a non-negative amount with at most two decimal places.');
  const [whole, fraction = ''] = text.trim().split('.');
  return toPaise(BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0')));
}
