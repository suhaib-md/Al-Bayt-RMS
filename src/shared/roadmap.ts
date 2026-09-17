export const modules = [
  { name: 'Staff access', ids: 'ACC-01–07', description: 'Individual accounts, roles, lockout and approval flows.', gate: 'M1' },
  { name: 'Menu & tables', ids: 'MEN · TBL', description: 'Local catalogue, portions, availability and table sessions.', gate: 'M1' },
  { name: 'Orders & kitchen', ids: 'ORD · KIT · PRN', description: 'Saved orders, incremental kitchen tickets and controlled printing.', gate: 'M1–M3' },
  { name: 'Billing & payments', ids: 'BIL · PAY', description: 'Invoice snapshots, cash, confirmed UPI and adjustments.', gate: 'M2' },
  { name: 'Close & reports', ids: 'DAY · REP', description: 'Business-day reconciliation, sales and collection exports.', gate: 'M2–M3' },
  { name: 'Recovery & sync', ids: 'BKP · SYN', description: 'Verified backups, restore and Sanity menu synchronisation.', gate: 'M1–M3' },
] as const;

export const decisions = [
  ['DEC-01', 'Client laptop, OS and permissions', 'M0'],
  ['DEC-02', 'Printers, KDS and private network', 'M0'],
  ['DEC-03', 'Tables, devices and peak workload', 'M0'],
  ['DEC-04', 'Accountant-approved taxes and invoice series', 'Before financial implementation'],
  ['DEC-05', 'Discount, cancellation and approval permissions', 'Before workflow implementation'],
  ['DEC-06', 'Cash, UPI and optional payment methods', 'M0'],
  ['DEC-07', 'Business-day and table-clearance policies', 'Before close implementation'],
  ['DEC-08', 'Backup destination, retention and recovery', 'Before backup implementation'],
  ['DEC-09', 'Optional modules selected in writing', 'M0'],
  ['DEC-10', 'Menu, modifiers and Sanity ownership', 'Before catalogue integration'],
  ['DEC-11', 'Customer data and retention', 'Before go-live'],
  ['DEC-12', 'Commercial terms, milestones and support', 'Before development starts'],
  ['DEC-13', 'English interface and receipt wording', 'Before UI and print approval'],
] as const;
