import { useCallback, useMemo, useState } from 'react';
import { useInfiniteQuery, useQueries, useQuery } from '@tanstack/react-query';
import { api, parameters } from '../services/api.js';

const SHELF_SIZE = 15;

export function useStoreCatalogue({ view, filters, terms, canLoadProducts, waitingForTyping, categoryWise,
  categoriesQuery, topCategories, customerId, policy, compact }) {
  const pageSize = compact ? 8 : 12;
  const scope = [customerId || 'guest', policy.prices, policy.stockDisplay, policy.offers];
  const filterQuery = parameters({ ...filters, q: terms });
  const summaryQuery = parameters({ ...filters, limit: 1 });
  const summary = useQuery({
    queryKey: ['catalog', 'products', 'summary', ...scope, summaryQuery],
    queryFn: ({ signal }) => api('/catalog/products?' + summaryQuery, { signal }),
    enabled: categoryWise,
  });
  const remoteProducts = useInfiniteQuery({
    queryKey: ['catalog', 'products', 'pages', ...scope, view, filterQuery, pageSize],
    queryFn: ({ pageParam, signal }) => api('/catalog/products?' + parameters({ ...filters, q: terms, page: pageParam, limit: pageSize }), { signal }),
    initialPageParam: 1,
    getNextPageParam: (last, _pages, page) => last.items.length && last.total > page * pageSize ? page + 1 : undefined,
    enabled: canLoadProducts && !categoryWise && !waitingForTyping,
  });
  const productPages = remoteProducts.data;
  const listing = useMemo(() => {
    if (!productPages) return undefined;
    const seen = new Set();
    const items = productPages.pages.flatMap(page => page.items).filter(item => {
      if (seen.has(item._id)) return false;
      seen.add(item._id);
      return true;
    });
    return { ...productPages.pages[0], total: productPages.pages.at(-1).total, items };
  }, [productPages]);
  const products = categoryWise ? summary : waitingForTyping ? { isPending: true } : { ...remoteProducts, data: listing };

  const shelfKey = JSON.stringify([view, ...scope, filterQuery]);
  const [progress, setProgress] = useState({ key: null, count: 1 });
  const visibleCount = progress.key === shelfKey ? progress.count : 1;
  const canShowShelves = categoryWise && categoriesQuery.isSuccess && summary.data?.total !== 0;
  const shelves = canShowShelves ? topCategories.slice(0, visibleCount) : [];
  const sectionQueries = useQueries({
    queries: shelves.map(cat => {
      const query = parameters({ ...filters, category: cat._id, subcategory: '', page: 1, limit: SHELF_SIZE });
      return {
        queryKey: ['catalog', 'products', 'shelf', ...scope, query],
        queryFn: ({ signal }) => api('/catalog/products?' + query, { signal }),
      };
    }),
  });
  const moreShelves = canShowShelves && visibleCount < topCategories.length;
  const loadShelf = useCallback(() => {
    setProgress(previous => {
      const currentCount = previous.key === shelfKey ? previous.count : 1;
      if (currentCount !== visibleCount) return previous;
      return { key: shelfKey, count: Math.min(topCategories.length, currentCount + 2) };
    });
  }, [shelfKey, topCategories.length, visibleCount]);
  const populatedSections = shelves.map((cat, index) => ({ cat, data: sectionQueries[index].data }))
    .filter(entry => entry.data?.items.length);
  const sectionsPending = categoryWise && (categoriesQuery.isPending || sectionQueries.some(query => query.isPending));
  const sectionError = sectionQueries.find(query => !query.data && query.isError);
  const lastShelfEmpty = !sectionsPending && sectionQueries.length > 0 && sectionQueries.at(-1)?.data?.items.length === 0;

  return { products, remoteProducts, populatedSections, sectionsPending, sectionError, moreShelves, loadShelf, lastShelfEmpty };
}
