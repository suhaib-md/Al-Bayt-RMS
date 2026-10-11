import { useEffect, useRef, useState } from 'react';
import type { CatalogueView, LineSnapshot, Selection } from '../shared/catalogue-contracts';
import { selectionSchema } from '../shared/catalogue-contracts';
import type { OrderAddition } from '../shared/order-contracts';
import { formatHundredths } from '../shared/settings-contracts';
import { api, ApiError } from './api';
import { Modal } from './modal';

export type DraftAddition = OrderAddition & { snapshot: LineSnapshot };
const money = (n: number) => `INR ${formatHundredths(n)}`;
export function OrderPicker({ itemId, view, csrf, connected, onClose, onAdd, onSessionChanged }: { itemId: string; view: CatalogueView; csrf: string; connected: boolean; onClose: () => void; onAdd: (addition: DraftAddition) => void; onSessionChanged: () => void }) {
  const item = view.catalogue!.items.find(item => item.id === itemId)!;
  const [portion, setPortion] = useState(''), [quantity, setQuantity] = useState('1'), [options, setOptions] = useState<string[]>([]), [charges, setCharges] = useState<string[]>([]), [note, setNote] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [fields, setFields] = useState<Record<string, string>>({}), [preview, setPreview] = useState<LineSnapshot | null>(null);
  const alert = useRef<HTMLDivElement>(null), received = useRef(Date.now()); const requestLatch = useRef(false);
  useEffect(() => { if (error) alert.current?.focus(); }, [error]);
  const variant = item.variants.find(v => v.id === portion), override = variant ? view.overrides[variant.id] : null;
  const price = override && Date.parse(override.expiresAt) > Date.parse(view.serverTime) + Date.now() - received.current ? override.pricePaise : variant?.pricePaise;
  const changed = () => { setPreview(null); setError(''); setFields({}); };
  async function review() {
    if (requestLatch.current || !connected) return; requestLatch.current = true; setBusy(true); setError(''); setFields({});
    try {
      const raw = { expectedVersion: view.version, expectedSettingsVersion: view.settingsVersion, itemId, variantId: portion, expectedUnitPricePaise: price, quantity: Number(quantity), optionIds: options, chargeIds: charges, note };
      const parsed = selectionSchema.safeParse(raw);
      if (!parsed.success) { setFields(Object.fromEntries(parsed.error.issues.map(issue => [String(issue.path[0]), issue.message]))); setError('Choose a portion and correct the quantity or preparation note.'); return; }
      if (parsed.data.quantity > (view.maxLineQuantity ?? 99)) { setFields({ quantity: 'Quantity exceeds the current maximum.' }); setError(`Choose a quantity from 1 to ${view.maxLineQuantity ?? 99}.`); return; }
      const snapshot = await api.cataloguePreview(parsed.data, csrf); setPreview(snapshot);
    } catch (caught) { if (caught instanceof ApiError && [401, 423].includes(caught.status)) onSessionChanged(); setError(caught instanceof Error ? caught.message : 'The price could not be reviewed.'); }
    finally { requestLatch.current = false; setBusy(false); }
  }
  function add() {
    if (!preview || busy || !connected) return;
    const selection: Selection = { expectedVersion: preview.catalogueVersion, expectedSettingsVersion: preview.settingsVersion, itemId, variantId: preview.variant.id, expectedUnitPricePaise: preview.unitPricePaise, quantity: preview.quantity, optionIds: preview.modifiers.map(option => option.id), chargeIds: preview.charges.map(charge => charge.id), note: preview.note };
    onAdd({ intentId: crypto.randomUUID(), selection, snapshot: preview });
  }
  return <Modal open title={`Add ${item.name}`} id="order-item" busy={busy} onClose={onClose}>
    <p id="order-item-description">Choose a portion and review the item. Adding it here leaves the order unsaved.</p>
    {!connected && <p className="ab-banner">Disconnected. Price review and addition need the local service.</p>}
    {error && <div ref={alert} className="ab-banner staff-error" role="alert" tabIndex={-1}>{error}</div>}
    <fieldset disabled={busy}>
      <div className="form-grid"><div className="ab-field"><label htmlFor="pos-portion">Portion</label><select id="pos-portion" className="ab-input" value={portion} aria-invalid={!!fields.variantId} aria-describedby={fields.variantId ? 'pos-portion-error' : undefined} onChange={event => { setPortion(event.target.value); changed(); }}><option value="">Choose a portion</option>{item.variants.filter(v => v.active).map(v => <option key={v.id} value={v.id}>{v.name} · {money(view.overrides[v.id] && Date.parse(view.overrides[v.id].expiresAt) > Date.parse(view.serverTime) ? view.overrides[v.id].pricePaise : v.pricePaise)}</option>)}</select>{fields.variantId && <p className="ab-error" id="pos-portion-error">Choose an active portion.</p>}</div><div className="ab-field"><label htmlFor="pos-quantity">Item quantity</label><input id="pos-quantity" className="ab-input" type="number" min="1" max={view.maxLineQuantity ?? 99} step="1" value={quantity} aria-invalid={!!fields.quantity} aria-describedby="pos-quantity-hint" onChange={event => { setQuantity(event.target.value); changed(); }} /><p id="pos-quantity-hint" className={fields.quantity ? 'ab-error' : 'ab-muted'}>Whole quantities from 1 to {view.maxLineQuantity ?? 99}.</p></div></div>
      {item.groups.map(group => <fieldset key={group.id}><legend>{group.name} · choose {group.min}–{group.max}</legend>{group.options.filter(option => option.active).map(option => <label className="catalogue-check" key={option.id}><input type="checkbox" checked={options.includes(option.id)} onChange={event => { setOptions(event.target.checked ? [...options, option.id] : options.filter(id => id !== option.id)); changed(); }} />{option.name} · {money(option.pricePaise)}</label>)}</fieldset>)}
      {!!view.catalogue!.charges.filter(charge => charge.active && charge.scope === 'item' && (!charge.itemIds.length || charge.itemIds.includes(itemId))).length && <fieldset><legend>Item charges</legend>{view.catalogue!.charges.filter(charge => charge.active && charge.scope === 'item' && (!charge.itemIds.length || charge.itemIds.includes(itemId))).map(charge => <label className="catalogue-check" key={charge.id}><input type="checkbox" checked={charges.includes(charge.id)} onChange={event => { setCharges(event.target.checked ? [...charges, charge.id] : charges.filter(id => id !== charge.id)); changed(); }} />{charge.name} · {money(charge.pricePaise)} per item</label>)}</fieldset>}
      <div className="ab-field"><label htmlFor="pos-preparation-note">Item preparation note</label><textarea id="pos-preparation-note" className="ab-input" maxLength={200} value={note} aria-invalid={!!fields.note} aria-describedby={fields.note ? 'pos-note-error' : undefined} onChange={event => { setNote(event.target.value); changed(); }} />{fields.note && <p id="pos-note-error" className="ab-error">Use printable English characters, up to 200.</p>}</div>
    </fieldset>
    {busy && <p role="status">Reviewing item price…</p>}
    {preview && <div className="ab-banner" role="status">Reviewed {preview.variant.name} · {preview.quantity} items · base unit {money(preview.unitPricePaise)}. Extras and item charges appear separately in the summary. The order is still unsaved.</div>}
    <div className="form-actions"><button className="ab-btn" disabled={busy || !connected} onClick={() => { void review(); }}>Review item price</button><button className="ab-btn ab-btn--primary" disabled={busy || !connected || !preview} onClick={add}>Add item</button><button className="ab-btn" disabled={busy} onClick={onClose}>Cancel item selection</button></div>
  </Modal>;
}
