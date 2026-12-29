import { api } from '../services/api.js';
import { useSia } from '../store/sia.js';
import { activeSellingUnits, availableForUnit, effectiveUnitPolicy, wholeUnit } from '../utils/kiosk.js';

const rootDialogs = { profile: 'profile', bills: 'bills', list: 'shoppingList', recent: 'recentlyViewed', favourites: 'favourites' };
export async function storefrontAction(action, store) {
  const { policy, canBrowse, settings, customer, shopping, guestAllowed } = store;
  if (action.kind === 'cart') {
    if (!shopping || !canBrowse || (!customer && !guestAllowed)) throw new Error('Sign in or enable shopping to add this item.');
    const product = await api('/catalog/products/' + action.id);
    const { variant, sellUnit, quantity } = action;
    const unitPolicy = effectiveUnitPolicy(product, settings);
    if (variant && !product.variants?.some(row => row.key === variant)) throw new Error('That shade is unavailable.');
    if (!variant && product.variants?.some(row => row.color)) throw new Error('Choose the shade in product details first.');
    const unit = sellUnit && unitPolicy.customerUnitSelection && activeSellingUnits(product, unitPolicy, variant).find(row => row.key === sellUnit);
    if (sellUnit && !unit) throw new Error('That selling unit is unavailable.');
    if (wholeUnit(unit?.name || product.unit) && quantity % 1000) throw new Error('Choose a whole quantity for this item.');
    const existing = store.cart().find(row => row.product._id === action.id && row.variant === variant && row.sellUnit === sellUnit)?.quantity || 0;
    if (availableForUnit(product, variant, sellUnit) < quantity + existing) throw new Error('That quantity is no longer available.');
    const before = store.version();
    await store.addBag([{ product, variant, sellUnit, quantity }], true);
    if (before !== store.version() || !store.cart().some(row => row.product._id === action.id && row.variant === variant && row.sellUnit === sellUnit && row.quantity >= quantity + existing)) {
      throw new Error('The bag was not updated. Check availability and try again.');
    }
    return;
  }
  const { target } = action;
  if (!canBrowse && !['theme', 'home', 'bills', 'support', 'profile'].includes(target)) throw new Error('Sign in to browse the store.');
  if (target === 'theme') { store.themeSet(action.theme); return; }
  if (target === 'bag') {
    if (!shopping) throw new Error('The shopping bag is unavailable.');
    store.resetLayers(); store.openBag(); return;
  }
  if (target === 'support') { store.resetLayers(); store.support(); return; }
  if (rootDialogs[target]) {
    const allowed = { profile: !!customer, bills: true, list: shopping, recent: policy.recentlyViewed, favourites: policy.favourites };
    if (!allowed[target]) throw new Error('This section is unavailable in the current store mode.');
    store.resetLayers(); store.setDialog(rootDialogs[target]); return;
  }
  if (target === 'video') {
    if (store.selected?._id !== action.id) {
      if (['pause', 'mute', 'unmute', 'close'].includes(action.command)) throw new Error('Open the product video first.');
      const product = await api('/catalog/products/' + action.id);
      store.resetLayers();
      store.open(product);
    }
    useSia.setState({ videoRequest: { id: action.id, variant: action.variant, command: action.command } });
    return;
  }
  if (target === 'product' || target === 'viewer') {
    const product = await api('/catalog/products/' + action.id);
    if (target === 'viewer' && (!policy.viewer3D || !(product.modelPath || product.spinImages?.length))) throw new Error('This product’s 3D preview is unavailable.');
    store.resetLayers();
    if (target === 'viewer') store.setViewer(product);
    else store.open(product);
    return;
  }
  if (target === 'offers' && !(policy.offers && policy.prices)) throw new Error('Offers are unavailable.');
  store.resetLayers();
  if (target === 'home') { store.selectTab('home'); window.scrollTo(0, 0); }
  if (target === 'categories') store.selectTab('categories');
  if (target === 'search' || target === 'offers') store.startBrowse(target === 'offers' ? 'offers' : 'all', action);
}
