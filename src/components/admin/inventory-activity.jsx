import { Clock3 } from 'lucide-react';

const inventoryDateTime = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  second: '2-digit',
  hour12: true,
  timeZoneName: 'short',
});

export function InventoryTime({ value }) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(+date)) return '—';
  return <time className="admin-inventory-time" dateTime={date.toISOString()}>{inventoryDateTime.format(date)}</time>;
}

export function LatestStockMovement({ movement, onShowHistory }) {
  if (!movement?.createdAt) return null;
  return <div className="admin-inventory-latest">
    <div role="status">
      <Clock3 size={16} aria-hidden="true"/>
      <strong>Latest stock update</strong>
      <InventoryTime value={movement.createdAt}/>
      {movement.product?.name && <span>{movement.product.name}</span>}
    </div>
    <button type="button" className="text-button" onClick={onShowHistory}>View history</button>
  </div>;
}
