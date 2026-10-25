import { mkdirSync, writeFileSync } from 'node:fs';
import { CALCULATION_RULES, calculateBill, creditLine, splitBill } from '../src/server/calculation.js';
import { equalShares, formatPaise } from '../src/shared/money.js';
import type { BillCalculation, BillTotals } from '../src/shared/billing-contracts.js';
import { fixtureInput, fixtures, type FinancialFixture } from '../tests/helpers/financial-fixtures.js';

// Writes an accountant-reviewable report of every development fixture: inputs, the engine's figures and whether they match.
const out = process.argv[2] ?? 'docs/testing/evidence/p10/calculation-report.md';
const inr = (paise: number) => formatPaise(paise);
const pct = (bps: number) => `${(bps / 100).toFixed(2)}%`;
const lines: string[] = [];
let checked = 0, matched = 0;
const verdict = (ok: boolean) => { checked++; if (ok) matched++; return ok ? '**Matches the expected figures.**' : '**DOES NOT MATCH the expected figures.**'; };
const totalsRow = (t: BillTotals) => `| ${inr(t.grossPaise)} | ${inr(t.discountPaise)} | ${inr(t.taxablePaise)} | ${inr(t.taxPaise)} | ${inr(t.unroundedPaise)} | ${inr(t.roundingPaise)} | ${inr(t.payablePaise)} |`;
const totalsHead = ['| Amount | Discount | Taxable | Tax | Before rounding | Rounding | Payable |', '| ---: | ---: | ---: | ---: | ---: | ---: | ---: |'];
function settings(f: FinancialFixture) {
  const s = fixtureInput(f).financial;
  return `${s.priceBasis === 'inclusive' ? 'Tax-inclusive' : 'Tax-exclusive'} prices · ${s.registration} · final rounding to the ${s.rounding === 'nearest-rupee' ? 'nearest rupee' : 'nearest paisa'} · ties ${s.roundingTie === 'half-even' ? 'to even' : 'rounded up'}${f.discount ? ` · bill discount ${f.discount.kind === 'fixed' ? inr(f.discount.amountPaise) : pct(f.discount.basisPoints)}` : ''}`;
}
function bill(calc: BillCalculation) {
  lines.push('| Line | Qty | Amount | Discount | Taxable | Tax | Total |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const line of calc.lines) lines.push(`| ${line.id}${line.parts.length > 1 ? ` (${line.parts.map(p => `${p.kind} ${inr(p.unitPaise)}`).join(' + ')})` : ''} | ${line.quantity} | ${inr(line.grossPaise)} | ${inr(line.discountPaise)} | ${inr(line.taxablePaise)} | ${inr(line.taxPaise)} | ${inr(line.totalPaise)} |`);
  lines.push('', ...calc.taxSummary.filter(row => row.rateBps > 0).map(row => `- ${row.componentLabel} ${pct(row.rateBps)} on ${inr(row.taxablePaise)} = ${inr(row.taxPaise)}`));
  lines.push('', ...totalsHead, totalsRow(calc.totals), '');
}

lines.push(`# Calculation report — ${CALCULATION_RULES}`, '',
  `Prepared ${new Date().toISOString().slice(0, 10)} with \`npm run report:calculations\` from \`tests/fixtures/financial-cases.json\`. Amounts are INR.`, '',
  `> ${fixtures.status} Every tax rate and profile below is a TEST profile. None of these rules or figures is restaurant tax advice or approved configuration. The accountant is asked to confirm or correct each rule and to supply real cases (Q31, DEC-04).`, '',
  '## Rules applied', '',
  '1. Each line part (item, paid extra, item charge) is the unit price multiplied by the quantity, in paise. Order charges are separate lines.',
  '2. One bill discount — a fixed amount, or a percentage of the discountable amount rounded with the tie rule — is shared over items and paid extras in proportion to their amount. Explicit charges are never discounted. Leftover paise go to the largest remainders, ties to the earlier line.',
  '3. Tax is worked out per line for each tax profile. Exclusive prices: each component is the taxable amount times its rate, rounded on its own. Inclusive prices: the taxable amount is the discounted price divided by one plus the total rate, rounded; the tax inside is shared between components by rate. Inclusive prices are never taxed again.',
  '4. The bill total is the sum of line totals. Final rounding to the nearest paisa or rupee is shown as its own amount and never changes a line or tax figure.',
  '5. Splitting a draft by item quantities shares each line\'s amounts, discount and tax between the new bills by quantity, so they add up to the original exactly; only final rounding is applied again per bill. Credits of part of a line use cumulative shares so that crediting every unit returns exactly the original line.',
  '');
const results: string[] = [];
for (const f of fixtures.cases) {
  lines.push(`## ${f.id} — ${f.title}`, '', `Source: ${f.source}`, '');
  try {
    if (f.type === 'shares') {
      const shares = equalShares(f.totalPaise!, f.count!);
      lines.push(`${inr(f.totalPaise!)} shared by ${f.count}: ${shares.map(inr).join(' + ')} = ${inr(shares.reduce((a, b) => a + b, 0))}.`, '', verdict(JSON.stringify(shares) === JSON.stringify(f.expect)), '');
    } else if (f.type === 'reject') {
      lines.push(`Settings: ${settings(f)}`, '');
      try { calculateBill(fixtureInput(f)); lines.push('Calculated without refusal.', '', verdict(false), ''); }
      catch (error) { const e = error as { code?: string; message: string }; lines.push(`Refused: “${e.message}” (${e.code}).`, '', verdict(e.code === f.code), ''); }
    } else {
      const calc = calculateBill(fixtureInput(f));
      lines.push(`Settings: ${settings(f)}`, '');
      if (f.type === 'bill') {
        bill(calc); const expect = f.expect as { totals: number[]; lines?: Record<string, number>; components?: Record<string, number> };
        const t = calc.totals, actual = [t.grossPaise, t.discountPaise, t.taxablePaise, t.taxPaise, t.unroundedPaise, t.roundingPaise, t.payablePaise];
        const ok = JSON.stringify(actual) === JSON.stringify(expect.totals) && Object.entries(expect.lines ?? {}).every(([id, total]) => calc.lines.find(l => l.id === id)?.totalPaise === total)
          && Object.entries(expect.components ?? {}).every(([label, paise]) => calc.taxSummary.filter(r => r.componentLabel === label).reduce((n, r) => n + r.taxPaise, 0) === paise);
        lines.push(`Expected: ${expect.totals.map(inr).join(' / ')} (amount / discount / taxable / tax / before rounding / rounding / payable).`, '', verdict(ok), '');
      } else if (f.type === 'split') {
        lines.push('Original draft:', ''); bill(calc);
        const split = splitBill(calc, f.split!.map(([id, entries]) => ({ id, lines: entries.map(([lineId, quantity]) => ({ lineId, quantity })) })));
        for (const child of split.children) lines.push(`Bill “${child.id}”: ${child.lines.map(l => `${l.id} × ${l.quantity}`).join(', ')}`, '', ...totalsHead, totalsRow(child.totals), '');
        const expect = (f.expect as { children: Record<string, number> }).children;
        const conserved = (['grossPaise', 'discountPaise', 'taxablePaise', 'taxPaise', 'unroundedPaise'] as const).every(key => split.children.reduce((n, c) => n + c.totals[key], 0) === calc.totals[key]);
        lines.push(`The bills add up to the original draft: ${conserved ? 'yes' : 'NO'}.`, '', verdict(conserved && Object.entries(expect).every(([id, payable]) => split.children.find(c => c.id === id)?.totals.payablePaise === payable)), '');
      } else if (f.type === 'credit') {
        lines.push('Original line:', ''); bill(calc);
        let credited = 0, ok = true;
        for (const [quantity, expected] of f.credits!) {
          try {
            const credit = creditLine(calc, calc.lines[0].id, credited, quantity);
            lines.push(`- Credit ${quantity} unit(s): amount ${inr(credit.grossPaise)}, discount ${inr(credit.discountPaise)}, tax ${inr(credit.taxPaise)}, total ${inr(credit.totalPaise)}.`);
            ok &&= credit.totalPaise === expected; credited += quantity;
          } catch (error) { lines.push(`- Credit ${quantity} unit(s): refused — ${(error as Error).message}`); ok &&= expected === (error as { code?: string }).code; }
        }
        lines.push('', verdict(ok), '');
      }
    }
  } catch (error) { lines.push(`Calculation failed: ${(error as Error).message}`, '', verdict(false), ''); }
  results.push(f.id);
}
lines.splice(lines.indexOf('## Rules applied'), 0, `**${matched} of ${checked} cases match their hand-derived expected figures.**`, '');
mkdirSync(out.replace(/[\\/][^\\/]+$/, ''), { recursive: true });
writeFileSync(out, lines.join('\n').replace(/\n{3,}/g, '\n\n') + '\n');
console.log(`${matched}/${checked} cases match (${results.length} fixtures) -> ${out}`);
if (matched !== checked) process.exitCode = 1;
