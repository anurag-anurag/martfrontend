import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { api, parameters } from '../../services/api.js';
import { AdminLoading } from './loading.jsx';

const PAGE_LIMIT = 10;

function pickerPosition(trigger) {
  const rect = trigger.getBoundingClientRect();
  const viewport = window.visualViewport;
  const leftEdge = viewport?.offsetLeft ?? 0;
  const topEdge = viewport?.offsetTop ?? 0;
  const rightEdge = leftEdge + (viewport?.width ?? document.documentElement.clientWidth);
  const bottomEdge = topEdge + (viewport?.height ?? window.innerHeight);
  const gap = 6;
  const gutter = 8;
  const width = Math.min(Math.max(rect.width, 240), rightEdge - leftEdge - 2 * gutter);
  const below = bottomEdge - rect.bottom - gap - gutter;
  const above = rect.top - topEdge - gap - gutter;
  const desired = 276;
  const opensUp = below < desired && above > below;
  return {
    left: Math.min(Math.max(rect.left, leftEdge + gutter), rightEdge - width - gutter),
    width,
    maxHeight: Math.min(desired, Math.max(168, opensUp ? above : below)),
    ...(opensUp ? { bottom: window.innerHeight - rect.top + gap } : { top: rect.bottom + gap }),
  };
}

export function CustomerPicker({
  id,
  'aria-describedby': describedBy,
  value,
  selectedCustomer,
  fallbackLabel = 'Walk-in customer',
  disabled = false,
  onChange,
}) {
  const generated = useId();
  const buttonId = id || generated;
  const listId = generated + '-customers';
  const trigger = useRef(null);
  const menu = useRef(null);
  const listRef = useRef(null);
  const searchInput = useRef(null);

  const [popup, setPopup] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const open = !!popup && !disabled;

  useEffect(() => {
    const trimmed = search.trim();
    const timer = setTimeout(() => setDebouncedSearch(trimmed), trimmed ? 220 : 0);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useInfiniteQuery({
    queryKey: ['admin', 'pos-customers', debouncedSearch],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      api('/admin/customers?' + parameters({ q: debouncedSearch, page: pageParam, limit: PAGE_LIMIT }), { signal }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + (page.items?.length || 0), 0);
      return loaded < (lastPage?.total || 0) ? allPages.length + 1 : undefined;
    },
    enabled: open,
  });

  const closeMenu = () => {
    setPopup(null);
    setSearch('');
    setDebouncedSearch('');
  };

  useEffect(() => {
    if (!open) return;
    const button = trigger.current;
    const dialog = button.closest('dialog[open]');
    const viewport = window.visualViewport;
    let frame;
    const closeOutside = event => {
      const target = event.target;
      if (!(target instanceof Node) || (!trigger.current?.contains(target) && !menu.current?.contains(target))) {
        closeMenu();
      }
    };
    const reposition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setPopup(current => current && { ...current, style: pickerPosition(button) });
      });
    };
    const followScroll = event => {
      if (!(event.target instanceof Node) || !menu.current?.contains(event.target)) reposition();
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) closeMenu();
    });
    visibility.observe(button);
    const size = new ResizeObserver(reposition);
    size.observe(button);
    document.addEventListener('pointerdown', closeOutside, true);
    window.addEventListener('scroll', followScroll, { capture: true, passive: true });
    window.addEventListener('resize', reposition);
    viewport?.addEventListener('resize', reposition);
    viewport?.addEventListener('scroll', reposition);
    dialog?.addEventListener('animationend', reposition);
    return () => {
      cancelAnimationFrame(frame);
      visibility.disconnect();
      size.disconnect();
      document.removeEventListener('pointerdown', closeOutside, true);
      window.removeEventListener('scroll', followScroll, true);
      window.removeEventListener('resize', reposition);
      viewport?.removeEventListener('resize', reposition);
      viewport?.removeEventListener('scroll', reposition);
      dialog?.removeEventListener('animationend', reposition);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => searchInput.current?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [debouncedSearch, open]);

  const maybeLoadMore = useCallback(() => {
    const el = listRef.current;
    if (!el || !query.hasNextPage || query.isFetchingNextPage || query.isPending) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight <= 32) {
      void query.fetchNextPage();
    }
  }, [query]);

  const toggleMenu = () => {
    if (disabled) return;
    if (open) {
      closeMenu();
      return;
    }
    const button = trigger.current;
    setSearch('');
    setDebouncedSearch('');
    setPopup({
      host: button.closest('dialog[open]') || document.fullscreenElement || document.body,
      style: pickerPosition(button),
    });
  };

  const selectOption = (nextId, row = null) => {
    onChange(nextId, row);
    closeMenu();
    requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
  };

  const displayLabel = selectedCustomer
    ? selectedCustomer.name + (selectedCustomer.phone ? ' · ' + selectedCustomer.phone : '')
    : fallbackLabel;

  const seen = new Set();
  const items = (query.data?.pages || [])
    .flatMap(page => page.items || [])
    .filter(row => {
      if (seen.has(row._id)) return false;
      seen.add(row._id);
      return true;
    });

  return (
    <span className="select-field">
      <button
        ref={trigger}
        id={buttonId}
        type="button"
        role="combobox"
        className="select-trigger"
        disabled={disabled}
        aria-describedby={describedBy}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={toggleMenu}
        onKeyDown={event => {
          if (!open && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
            event.preventDefault();
            toggleMenu();
          } else if (open && event.key === 'Escape') {
            event.preventDefault();
            closeMenu();
          }
        }}
      >
        <span className="select-value" title={displayLabel}>{displayLabel}</span>
        <span className="select-arrow" aria-hidden="true"><ChevronDown size={17} strokeWidth={1.8} /></span>
      </button>
      {open && createPortal(
        <div
          ref={menu}
          className="select-menu customer-picker-menu"
          style={popup.style}
          onKeyDown={event => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              closeMenu();
              requestAnimationFrame(() => trigger.current?.focus({ preventScroll: true }));
            }
          }}
        >
          <div className="customer-picker-search">
            <Search size={15} className="shrink-0 text-muted" aria-hidden="true" />
            <input
              ref={searchInput}
              type="search"
              aria-label="Search customer by name or mobile"
              placeholder="Search name or mobile"
              value={search}
              maxLength={120}
              onChange={event => setSearch(event.target.value)}
            />
            {search && (
              <button
                type="button"
                className="icon-button customer-picker-clear"
                aria-label="Clear customer search"
                onClick={() => {
                  setSearch('');
                  setDebouncedSearch('');
                  searchInput.current?.focus({ preventScroll: true });
                }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label="Customers"
            className="customer-picker-list"
            onScroll={maybeLoadMore}
          >
            {!debouncedSearch && (
              <li role="option" aria-selected={!value}>
                <button
                  type="button"
                  className="customer-picker-option"
                  data-selected={!value || undefined}
                  onClick={() => selectOption('', null)}
                >
                  <span className="truncate font-medium">{fallbackLabel}</span>
                  {!value && <Check size={16} strokeWidth={2} className="shrink-0 text-accent" aria-hidden="true" />}
                </button>
              </li>
            )}
            {query.isPending && (
              <li role="presentation"><AdminLoading variant="customer-options" count={3} label="Loading customers"/></li>
            )}
            {query.isError && !items.length && (
              <li className="customer-picker-state">
                <span>Could not load customers.</span>
                <button type="button" className="text-button" onClick={() => query.refetch()}>Retry</button>
              </li>
            )}
            {!query.isPending && !query.isError && !items.length && (
              <li className="customer-picker-state">No matching customers</li>
            )}
            {items.map(row => {
              const selected = row._id === value;
              return (
                <li key={row._id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    className="customer-picker-option"
                    data-selected={selected || undefined}
                    onClick={() => selectOption(row._id, row)}
                  >
                    <span className="min-w-0 text-start">
                      <span className="block truncate font-medium">{row.name}</span>
                      {row.phone && <span className="block truncate text-xs text-muted">{row.phone}</span>}
                    </span>
                    {selected && <Check size={16} strokeWidth={2} className="shrink-0 text-accent" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
            {query.isFetchingNextPage && (
              <li className="customer-picker-state" role="status">Loading more…</li>
            )}
            {query.isFetchNextPageError && (
              <li className="customer-picker-state">
                <span>Could not load more.</span>
                <button type="button" className="text-button" onClick={() => query.fetchNextPage()}>Retry</button>
              </li>
            )}
          </ul>
        </div>,
        popup.host,
      )}
    </span>
  );
}
