import { api, parameters } from './api.js';

// These are the bounds of the existing catalogue endpoints.
const pageSize = 100;
const lastPage = 200;

export async function loadProductPages(path, filters, signal) {
  const products = new Map();
  let total = 0;
  for (let page = 1; page <= lastPage; page++) {
    const result = await api(path + '?' + parameters({ ...filters, page, limit: pageSize }), { signal });
    total = result.total;
    if (total > pageSize * lastPage) throw new Error('This catalogue exceeds the existing search page limit.');
    for (const product of result.items) products.set(product._id, product);
    if (page * pageSize >= total) break;
  }
  if (products.size !== total) throw new Error('The catalogue changed while loading. Try again.');
  return Array.from(products.values());
}
