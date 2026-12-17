import { useMemo, useRef, useState } from 'react';
import { Lock, Minus, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { milli, price, qty, send, uuid } from '../../services/api.js';
import { wholeUnit } from '../../utils/kiosk.js';
import { Field, Select, useAction } from '../ui/index.jsx';
import { ModalForm } from './shared.jsx';

export const BILL_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000;

export function editTimeRemainingMs(sale, now = Date.now()) {
  if (!sale?.createdAt) return 0;
  const createdMs = new Date(sale.createdAt).getTime();
  if (!Number.isFinite(createdMs)) return 0;
  return Math.max(0, createdMs + BILL_EDIT_WINDOW_MS - now);
}

export function isSaleEditableClient(sale, now = Date.now()) {
  if (editTimeRemainingMs(sale, now) <= 0) return false;
  return (sale?.items || []).some((item) => item.quantity > 0 && !(item.returned > 0));
}

export function formatEditWindowLeft(sale, now = Date.now()) {
  const left = editTimeRemainingMs(sale, now);
  if (left <= 0) return 'Locked (24h expired)';
  const totalMinutes = Math.max(1, Math.ceil(left / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m left to edit` : `${minutes}m left to edit`;
}

function unitStepFor(item) {
  const unitName = item.sellUnit && item.sellUnitName ? item.sellUnitName : item.unit;
  return wholeUnit(unitName) ? 1 : 0.001;
}

function displayMaxCount(item) {
  if (item.sellUnit && item.conversion > 0 && item.conversion !== 1000) {
    return (item.sellQuantity ?? Math.round((item.quantity * 1000) / item.conversion)) / 1000;
  }
  return item.quantity / 1000;
}

function toBaseQuantity(item, sellCount) {
  if (sellCount <= 0) return 0;
  if (item.sellUnit && item.conversion > 0 && item.conversion !== 1000) {
    return Math.min(item.quantity, Math.round(sellCount * item.conversion));
  }
  return Math.min(item.quantity, milli(sellCount));
}

function roundLineProportion(amount, keptBaseQty, origBaseQty) {
  if (!origBaseQty || keptBaseQty <= 0) return 0;
  if (keptBaseQty >= origBaseQty) return amount;
  return Math.round((amount * keptBaseQty) / origBaseQty);
}

export function EditBillModal({ sale, onClose, onSaved }) {
  const last = useRef(null);
  const action = useAction();
  const currency = sale.invoice?.currency || 'INR';
  const [counts, setCounts] = useState(() => sale.items.map((item) => displayMaxCount(item)));
  const [refundMethod, setRefundMethod] = useState('cash');
  const [reason, setReason] = useState('Customer removed unwanted item');

  const preview = useMemo(() => {
    const lines = sale.items.map((item, index) => {
      const maxCount = displayMaxCount(item);
      const lockedLine = (item.returned || 0) > 0;
      const keptCount = lockedLine ? maxCount : Math.max(0, Math.min(maxCount, Number(counts[index]) || 0));
      const keptBaseQty = lockedLine ? item.quantity : toBaseQuantity(item, keptCount);
      const origLineTotal = (item.net || 0) + (item.tax || 0);
      const nextLineTotal = roundLineProportion(origLineTotal, keptBaseQty, item.quantity);
      return {
        index,
        item,
        maxCount,
        keptCount,
        keptBaseQty,
        lockedLine,
        origLineTotal,
        nextLineTotal,
        changed: keptBaseQty !== item.quantity,
      };
    });
    const newTotal = lines.reduce((sum, entry) => sum + entry.nextLineTotal, 0);
    const adjustmentAmount = Math.max(0, sale.total - newTotal);
    const changedCount = lines.filter((entry) => entry.changed).length;
    return { lines, newTotal, adjustmentAmount, changedCount };
  }, [sale.items, sale.total, counts]);

  const setLineCount = (index, nextValue) => {
    const item = sale.items[index];
    const maxCount = displayMaxCount(item);
    const step = unitStepFor(item);
    const num = Number(nextValue);
    const clamped = Number.isFinite(num) ? Math.max(0, Math.min(maxCount, num)) : 0;
    const rounded = step === 1 ? Math.round(clamped) : Math.round(clamped * 1000) / 1000;
    setCounts((prev) => prev.map((value, idx) => (idx === index ? rounded : value)));
  };

  return (
    <ModalForm
      fullscreenMobile
      wide
      title={`Edit bill · ${sale.number}`}
      subtitle={`${sale.buyer?.name || 'Walk-in Customer'} · ${formatEditWindowLeft(sale)}`}
      button={`Save updated bill (${price(preview.newTotal, currency)})`}
      onClose={onClose}
      onSubmit={async () => {
        if (!preview.changedCount) {
          throw new Error('Reduce or remove at least one item quantity before saving.');
        }
        if (!reason.trim()) {
          throw new Error('Enter a reason for editing this bill.');
        }
        const items = preview.lines.map((entry) => ({
          index: entry.index,
          quantity: entry.keptBaseQty,
        }));
        const body = { items, refundMethod, reason: reason.trim() };
        const payload = JSON.stringify(body);
        if (last.current?.payload !== payload) {
          last.current = { payload, key: uuid() };
        }
        const updated = await action(
          () => send('/admin/sales/' + sale._id, { ...body, key: last.current.key }, 'PATCH'),
          'Bill updated & PDF regenerated',
          'refund',
        );
        if (onSaved) onSaved(updated);
      }}
    >
      <div className="rounded-xl border border-line bg-soft/60 p-3 text-xs sm:text-sm">
        <p className="font-semibold text-ink">
          Remove or reduce items the customer does not want. Removed quantities restore back to inventory automatically.
        </p>
        <p className="mt-1 text-muted">
          Completed bill stays saved in history alongside the updated invoice & regenerated PDF.
        </p>
      </div>

      <ul className="grid gap-2.5">
        {preview.lines.map(({ index, item, maxCount, keptCount, lockedLine, origLineTotal, nextLineTotal, changed }) => {
          const step = unitStepFor(item);
          const unitLabel = item.sellUnit && item.sellUnitName ? item.sellUnitName : item.unit;
          const variantLabel = item.variantName || item.variant;
          return (
            <li
              key={index}
              className={`grid gap-2 rounded-xl border p-3 transition-colors ${changed ? 'border-accent bg-tint/40' : 'border-line bg-card'}`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <strong className="block text-sm text-ink">
                    {item.name}{variantLabel ? ` — ${variantLabel}` : ''}
                  </strong>
                  <small className="text-xs text-muted">
                    Billed: {maxCount} {unitLabel} · {price(origLineTotal, currency)}
                    {item.variantSku ? ` · ${item.variantSku}` : ''}
                  </small>
                </div>
                <div className="text-right text-sm tabular-nums">
                  {changed ? (
                    <>
                      <del className="mr-1.5 text-xs text-muted">{price(origLineTotal, currency)}</del>
                      <strong className="text-accent">{keptCount === 0 ? 'Removed' : price(nextLineTotal, currency)}</strong>
                    </>
                  ) : (
                    <strong>{price(origLineTotal, currency)}</strong>
                  )}
                </div>
              </div>

              {lockedLine ? (
                <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                  <Lock size={13} /> Already has a formal return ({qty(item.returned)} {item.unit}) — locked.
                </p>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-soft/60 p-1">
                    <button
                      type="button"
                      className="icon-button size-8"
                      aria-label={`Decrease ${item.name}`}
                      disabled={keptCount <= 0}
                      onClick={() => setLineCount(index, keptCount - step)}
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      aria-label={`Kept quantity for ${item.name}`}
                      className="w-16 rounded-lg border border-line bg-card px-2 py-1 text-center text-sm font-semibold tabular-nums"
                      type="number"
                      min="0"
                      max={maxCount}
                      step={step}
                      value={keptCount}
                      onChange={(e) => setLineCount(index, e.target.value)}
                    />
                    <button
                      type="button"
                      className="icon-button size-8"
                      aria-label={`Increase ${item.name}`}
                      disabled={keptCount >= maxCount}
                      onClick={() => setLineCount(index, keptCount + step)}
                    >
                      <Plus size={14} />
                    </button>
                    <span className="px-1.5 text-xs text-muted">{unitLabel}</span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {changed && (
                      <button
                        type="button"
                        className="secondary px-2.5 py-1.5 text-xs"
                        onClick={() => setLineCount(index, maxCount)}
                      >
                        <RotateCcw size={13} /> Restore
                      </button>
                    )}
                    {keptCount > 0 && (
                      <button
                        type="button"
                        className="secondary px-2.5 py-1.5 text-xs text-danger"
                        onClick={() => setLineCount(index, 0)}
                      >
                        <Trash2 size={13} /> Remove item
                      </button>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="grid gap-1.5 rounded-xl border border-line bg-soft/60 p-3 text-sm tabular-nums">
        <div className="flex items-center justify-between text-muted">
          <span>{sale.originalBill ? 'Previous bill total' : 'Completed bill total'}</span>
          <span>{price(sale.total, currency)}</span>
        </div>
        <div className="flex items-center justify-between font-semibold text-danger">
          <span>Refund / adjustment amount</span>
          <span>-{price(preview.adjustmentAmount, currency)}</span>
        </div>
        <div className="flex items-center justify-between border-t border-line pt-1.5 text-base font-bold text-ink">
          <span>Updated bill total</span>
          <span className="text-accent">{price(preview.newTotal, currency)}</span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Refund / adjustment method">
          <Select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
            <option value="cash">Cash returned at counter</option>
            <option value="upi">UPI refund</option>
            <option value="card">Card refund</option>
            {sale.customer && <option value="credit">Adjust customer credit</option>}
          </Select>
        </Field>
        <Field
          label="Edit reason"
          value={reason}
          placeholder="Customer removed unwanted item"
          onChange={(e) => setReason(e.target.value)}
          required
        />
      </div>
    </ModalForm>
  );
}
