import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { parameters } from '../../services/api.js';
import { useAdmin } from '../ui/index.jsx';
import { Data } from './shared.jsx';

const normalizeCode = value => String(value || '').replace(/[\s_-]+/g, '').toUpperCase();

function exactProduct(rows, term) {
  const name = term.toLowerCase();
  const code = normalizeCode(term);
  return rows.find(row => {
    if ([row.name, row.nameHi].some(value => value?.toLowerCase() === name)) return true;
    if (!code) return false;
    const variants = (row.variants || []).filter(variant => !variant.archived && variant.active !== false);
    const units = (row.sellingUnits || []).filter(unit => unit.active !== false);
    return [row.sku, row.barcode, ...(row.scanCodes || []), ...variants.flatMap(variant => [variant.sku, variant.barcode]), ...units.map(unit => unit.barcode)]
      .some(value => normalizeCode(value) === code);
  });
}

export function InventoryProductSearch({ filter, onSelect, label }) {
  const [text, setText] = useState('');
  const [term, setTerm] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [open, setOpen] = useState(false);
  const searchRef = useRef(null);
  const matchesId = useId();
  const input = text.trim();
  const results = useAdmin('inventory-product-search', '/admin/products?' + parameters({ q: term, limit: 12 }), Boolean(term));
  const showMatches = open && Boolean(term) && input === term;

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(input), 200);
    return () => window.clearTimeout(timer);
  }, [input]);

  const choose = useCallback(row => {
    onSelect(row);
    setOpen(false);
    setText('');
    setTerm('');
    setSubmitted('');
  }, [onSelect]);

  const closeMatches = useCallback(() => {
    setOpen(false);
    setSubmitted('');
  }, []);

  useEffect(() => {
    if (!open) return;
    const dismissOutside = event => {
      if (!searchRef.current?.contains(event.target)) closeMatches();
    };
    document.addEventListener('pointerdown', dismissOutside);
    document.addEventListener('focusin', dismissOutside);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside);
      document.removeEventListener('focusin', dismissOutside);
    };
  }, [closeMatches, open]);

  useEffect(() => {
    if (!submitted || submitted !== input || submitted !== term || !results.data || results.isError) return;
    const { items, total } = results.data;
    const match = exactProduct(items, term) || (total === 1 ? items[0] : null);
    if (match) choose(match);
  }, [choose, input, results.data, results.isError, submitted, term]);

  return <div className="admin-inventory-search" ref={searchRef}>
    <div className="admin-inventory-search-anchor" onKeyDown={event => {
      if (event.key !== 'Escape' || !open || !input) return;
      event.preventDefault();
      event.stopPropagation();
      searchRef.current?.querySelector('input')?.focus();
      closeMatches();
    }}>
      <form onSubmit={event => {
        event.preventDefault();
        if (!input) return;
        if (term === input && results.isError) void results.refetch();
        setOpen(true);
        setTerm(input);
        setSubmitted(input);
      }} className="admin-inventory-search-entry">
        <button type="submit" className="admin-inventory-search-icon" aria-label="Search inventory"
          disabled={!input || (submitted === input && results.isPending)}>
          <Search size={19} aria-hidden="true"/>
        </button>
        <input type="search" aria-label="Find inventory product" placeholder="Name, SKU or barcode"
          aria-controls={showMatches ? matchesId : undefined}
          maxLength={140} enterKeyHint="search" autoComplete="off" value={text}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={event => { setText(event.target.value); setOpen(true); setSubmitted(''); }}/>
      </form>
      {showMatches && <div id={matchesId} className="admin-inventory-search-results">
        <Data query={results} loading="pos-items" loadingCount={2}>
          {({ items }) => items.length ? <ul className="admin-inventory-matches" aria-label="Matching products">
            {items.map(row => <li key={row._id}>
              <button type="button" onClick={() => choose(row)} title={row.name}><strong>{row.name}</strong><small>{row.sku}</small></button>
            </li>)}
          </ul> : <p className="admin-inventory-no-matches" role="status">No matching products</p>}
        </Data>
      </div>}
    </div>
    {filter && <div className="admin-inventory-selection">
      <span>{label || 'Selected product'}</span>
      <button className="text-button" type="button" onClick={() => choose(null)}><X size={15} aria-hidden="true"/> Clear</button>
    </div>}
  </div>;
}
