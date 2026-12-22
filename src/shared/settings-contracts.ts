import { z } from 'zod';

// English thermal output uses a conservative printable set until real hardware is tested.
const text = (max: number) => z.string().trim().min(1, 'Enter a value.').max(max).regex(/^[\x20-\x7e]+$/, 'Use supported English printable characters.');
const optionalText = (max: number) => text(max).nullable();
const identifier = text(64).regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/, 'Use letters, numbers, full stops, dashes or underscores.');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a valid 24-hour time.');
const paise = z.number().int().nonnegative().safe().max(1_000_000_000);
const basisPoints = z.number().int().min(0).max(10_000);

export const settingsSchema = z.object({
  origin: z.enum(['test', 'configured']),
  identity: z.object({
    name: optionalText(120), address: optionalText(300), phone: optionalText(40),
    email: z.string().trim().email('Enter a valid email address.').max(120).nullable(),
    receiptText: optionalText(200), halalText: optionalText(200),
  }).strict(),
  hours: z.array(z.object({ day: z.number().int().min(0).max(6), closed: z.boolean(), open: time.nullable(), close: time.nullable() }).strict()).max(7),
  tables: z.array(z.object({ id: identifier, label: text(40), capacity: z.number().int().min(1).max(100), zone: optionalText(40), active: z.boolean() }).strict()).max(100),
  printing: z.object({
    counter: optionalText(120), kitchen: optionalText(120), mode: z.enum(['pending', 'simulated', 'device-pending-verification']),
    kotCopies: z.number().int().min(1).max(5), billCopies: z.number().int().min(1).max(5),
    paperColumns: z.union([z.literal(32), z.literal(42), z.literal(48)]).optional(),
    simulatedOutcome: z.enum(['accepted', 'definite-failure', 'uncertain']).optional(),
    // No drawer is selected (DEC-02); only the labelled TEST simulation exists until hardware is verified.
    cashDrawer: z.enum(['none', 'simulated']).optional(),
  }).strict(),
  day: z.object({
    cutoffReminder: time.nullable(), clearance: z.enum(['pending', 'staff-confirmed', 'departure-confirmed']),
    carryForward: z.enum(['pending', 'block', 'approved-exceptions']), openingFloatPaise: paise.nullable(),
    // Preserve omitted legacy fields in saved payloads and durable request fingerprints.
    varianceLimitPaise: paise.nullable(), openingDateWindowDays: z.number().int().min(0).max(30).nullable().optional(),
    // Cash put in or taken out above this needs a fresh owner approval; omitted or null means every movement does.
    cashMovementApprovalPaise: paise.nullable().optional(),
  }).strict(),
  limits: z.object({
    operatorDiscountPaise: paise.nullable(), operatorDiscountBps: basisPoints.nullable(),
    availabilityWriter: z.enum(['pending', 'owner', 'operator']), businessDayOpener: z.enum(['pending', 'owner', 'operator']).optional(),
    sentCancellationApproval: z.enum(['pending', 'owner']), refundApproval: z.enum(['pending', 'owner']),
    tableReleaseException: z.enum(['pending', 'disabled', 'owner']).optional(),
    tableSessionWriter: z.enum(['pending', 'owner', 'operator']).optional(),
    orderWriter: z.enum(['pending', 'owner', 'operator']).optional(),
    unsentCancellationApproval: z.enum(['pending', 'owner', 'none']).optional(),
    // Who may confirm that a UPI payment arrived; omitted or pending means the owner only.
    upiVerifier: z.enum(['pending', 'owner', 'operator']).optional(),
    // Who may count and close the day; omitted or pending means the owner only.
    businessDayCloser: z.enum(['pending', 'owner', 'operator']).optional(),
  }).strict(),
    orders: z.object({ maxLineQuantity: z.number().int().min(1).max(999) }).strict().optional(),
    // Omitted until the owner decides; the service then uses its labelled development proposal.
    // Omitted until the accountant confirms the series (Q32); final invoices cannot be issued while it is missing.
    invoicing: z.object({ prefix: z.string().regex(/^[A-Z0-9]{1,4}$/, 'Use 1–4 capital letters or digits.'), firstNumber: z.number().int().min(1).max(999_999), yearStartMonth: z.number().int().min(1).max(12),
      // Omitted until the accountant confirms the credit-note process (DEC-04); credit notes cannot be issued while it is missing.
      creditPrefix: z.string().regex(/^[A-Z0-9]{1,4}$/, 'Use 1–4 capital letters or digits.').optional() }).strict().refine(value => value.creditPrefix !== value.prefix, { path: ['creditPrefix'], message: 'Credit notes need a different prefix from invoices.' }).optional(),
    backup: z.object({ intervalMinutes: z.number().int().min(5).max(60), hourly: z.number().int().min(1).max(168), daily: z.number().int().min(0).max(366), monthly: z.number().int().min(0).max(120) }).strict().optional(),
    financial: z.object({
    status: z.enum(['pending', 'test', 'approved']), registration: z.enum(['pending', 'registered', 'unregistered']),
    registrationNumber: optionalText(40), priceBasis: z.enum(['pending', 'inclusive', 'exclusive']),
    rounding: z.enum(['pending', 'nearest-paise', 'nearest-rupee']),
    roundingTie: z.enum(['pending', 'half-up', 'half-even']),
    profiles: z.array(z.object({ id: identifier, label: text(80), components: z.array(z.object({ label: text(40), rateBps: basisPoints }).strict()).max(4) }).strict()).max(30),
    accountant: optionalText(80), approvalReference: optionalText(160), approvedOn: z.iso.date().nullable(),
  }).strict(),
}).strict().superRefine((value, ctx) => {
  const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
  const unique = (values: string[], path: string, message: string) => { if (new Set(values).size !== values.length) issue([path], message); };
  unique(value.hours.map(hour => String(hour.day)), 'hours', 'Each weekday can have only one opening interval.');
  value.hours.forEach((hour, index) => {
    if (hour.closed && (hour.open || hour.close)) issue(['hours', index, 'closed'], 'Closed days cannot include opening times.');
    if (!hour.closed && (!hour.open || !hour.close || hour.open === hour.close)) issue(['hours', index, 'close'], 'Open days need distinct opening and closing times.');
  });
  unique(value.tables.map(table => table.id), 'tables', 'Table identifiers must be unique.');
  unique(value.tables.map(table => table.label.toLowerCase()), 'tables', 'Table labels must be unique.');
  unique(value.financial.profiles.map(profile => profile.id), 'financial', 'Tax profile identifiers must be unique.');
  const financial = value.financial;
  financial.profiles.forEach((profile, index) => {
    if (new Set(profile.components.map(component => component.label.toLowerCase())).size !== profile.components.length) issue(['financial', 'profiles', index, 'components'], 'Tax component names must be unique within a profile.');
    if (profile.components.reduce((sum, component) => sum + component.rateBps, 0) > 10_000) issue(['financial', 'profiles', index, 'components'], 'The combined tax rate cannot exceed 100%.');
  });
  if (financial.registration !== 'registered' && financial.registrationNumber !== null) issue(['financial', 'registrationNumber'], 'A registration number requires registered status.');
  if (financial.registration === 'unregistered' && financial.profiles.some(profile => profile.components.some(component => component.rateBps > 0))) issue(['financial', 'profiles'], 'Unregistered billing cannot collect tax.');
  if (financial.status === 'pending' && financial.profiles.length) issue(['financial', 'profiles'], 'Choose Test profile or record accountant approval before entering tax profiles.');
  if (financial.status !== 'pending') {
    if (financial.registration === 'pending') issue(['financial', 'registration'], 'Select a registration status for this profile.');
    if (financial.registration === 'registered' && !financial.registrationNumber) issue(['financial', 'registrationNumber'], 'Enter the registration number for a registered profile.');
    if (financial.priceBasis === 'pending') issue(['financial', 'priceBasis'], 'Select inclusive or exclusive prices.');
    if (financial.rounding === 'pending') issue(['financial', 'rounding'], 'Select the approved or test rounding rule.');
    if (financial.roundingTie === 'pending') issue(['financial', 'roundingTie'], 'Select the approved or test treatment of rounding ties.');
    if (financial.registration === 'registered' && (!financial.profiles.length || financial.profiles.some(profile => !profile.components.length))) issue(['financial', 'profiles'], 'Registered profiles need explicit tax components, including any approved zero rate.');
  }
  if (financial.status === 'approved') {
    if (value.origin !== 'configured') issue(['financial', 'status'], 'Test settings cannot claim accountant approval.');
    for (const key of ['accountant', 'approvalReference', 'approvedOn'] as const) if (!financial[key]) issue(['financial', key], 'Record the accountant and approval evidence before approving this profile.');
  } else if (financial.accountant || financial.approvalReference || financial.approvedOn) issue(['financial', 'status'], 'Approval evidence belongs only to an approved financial profile.');
  if (financial.status === 'test' && value.origin !== 'test') issue(['financial', 'status'], 'Test financial profiles require Test settings.');
  if (value.printing.mode === 'simulated' && value.origin !== 'test') issue(['printing', 'mode'], 'Simulated printing requires Test settings.');
  if (value.printing.mode === 'pending' && (value.printing.counter || value.printing.kitchen)) issue(['printing', 'mode'], 'Select a print configuration before assigning printers.');
});

export type RestaurantSettings = z.infer<typeof settingsSchema>;
export const saveSettingsSchema = z.object({
  expectedVersion: z.number().int().nonnegative().safe(), effectiveAt: z.iso.datetime({ precision: 3 }).nullable(),
  reason: text(500).min(3, 'Enter a reason of at least 3 characters.'), settings: settingsSchema,
}).strict();
export type SaveSettingsInput = z.infer<typeof saveSettingsSchema>;
export interface SettingsRevision {
  id: string; version: number; effectiveAt: string; createdAt: string; actorId: string; approverId: string;
  reason: string; settings: RestaurantSettings;
}
export interface SettingsView {
  version: number; state: 'unconfigured' | 'test' | 'configured';
  current: SettingsRevision | null; latest: SettingsRevision | null;
  pending: string[]; liveInvoicingEnabled: false; serverTime: string;
}
export interface SettingsHistory { revisions: SettingsRevision[]; beforeVersion: number | null }

export function emptySettings(): RestaurantSettings {
  return {
    origin: 'test', identity: { name: null, address: null, phone: null, email: null, receiptText: null, halalText: null }, hours: [], tables: [],
    printing: { counter: null, kitchen: null, mode: 'pending', kotCopies: 1, billCopies: 1 },
    day: { cutoffReminder: null, clearance: 'pending', carryForward: 'pending', openingFloatPaise: null, varianceLimitPaise: null, openingDateWindowDays: null },
    limits: { operatorDiscountPaise: null, operatorDiscountBps: null, availabilityWriter: 'pending', businessDayOpener: 'pending', sentCancellationApproval: 'pending', refundApproval: 'pending' },
    financial: { status: 'pending', registration: 'pending', registrationNumber: null, priceBasis: 'pending', rounding: 'pending', roundingTie: 'pending', profiles: [], accountant: null, approvalReference: null, approvedOn: null },
  };
}

// Decimal entry conversion uses digits only. Empty input is explicitly unanswered, never zero.
export function parseHundredths(value: string): number | null {
  if (!value.trim()) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(value)) throw new Error('Enter a nonnegative amount with at most two decimal places.');
  const [whole, fraction = ''] = value.split('.');
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (result > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('The value is too large.');
  return Number(result);
}
export function formatHundredths(value: number | null): string {
  return value === null ? '' : `${Math.floor(value / 100)}.${String(value % 100).padStart(2, '0')}`;
}
