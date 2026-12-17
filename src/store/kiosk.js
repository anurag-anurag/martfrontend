import { create } from 'zustand';
import { effectiveStockVariant, requiresVariantSelection } from '../../Shared/pricing.mjs';
import { emitFeedback } from '../services/feedback.js';

export const blankProfile = () => ({ favourites:[], shoppingList:[], recentlyViewed:[], shoppingItems:[] });
const shoppingStorageKey = 'sgs-shopping-session-v1';
const referencePattern = /^[A-Z0-9]{8,32}$/;
const activeStatuses = ['open', 'pending', 'retrieved', 'processing'];
export const isActivePass = (pass, status = pass?.status) => !!pass && activeStatuses.includes(status) && Date.parse(pass.expiresAt) > Date.now();

function readShopping(accountId) {
  const empty = { cart: [], passes: [], ticket: null };
  try {
    const saved = JSON.parse(sessionStorage.getItem(shoppingStorageKey));
    if (saved?.accountId !== accountId || !Array.isArray(saved.cart) || !Array.isArray(saved.passes)) return empty;
    const cart = saved.cart.filter(item => item?.product && /^[a-f0-9]{24}$/i.test(item.product._id) &&
      Number.isSafeInteger(item.quantity) && item.quantity > 0 &&
      typeof item.variant === 'string' && typeof item.sellUnit === 'string' &&
      item.key === item.product._id + ':' + item.variant + ':' + item.sellUnit);
    const passes = saved.passes.filter(pass => referencePattern.test(pass?.code || '') &&
      /^[\w-]{43}$/.test(pass.access || '') && isActivePass(pass)).map(pass => ({ ...pass, restored: true }));
    return { cart, passes, ticket: passes.find(pass => pass.code === saved.activeCode) || passes.at(-1) || null };
  } catch { return empty; }
}

function saveShopping({ accountId, cart, passes, ticket }) {
  try {
    if (!ticket && !cart.length) {
      if (accountId === null) {
        const existing = JSON.parse(sessionStorage.getItem(shoppingStorageKey) || 'null');
        if (existing?.accountId) return;
      }
      sessionStorage.removeItem(shoppingStorageKey);
      return;
    }
    const activePasses = passes.filter(pass => isActivePass(pass)).map(({ code, access, owner, status, createdAt, expiresAt, currency, estimatedTotal }) =>
      ({ code, access, owner, status, createdAt, expiresAt, currency, estimatedTotal }));
    if (!activePasses.length && !cart.length) { sessionStorage.removeItem(shoppingStorageKey); return; }
    sessionStorage.setItem(shoppingStorageKey, JSON.stringify({ accountId, cart, passes: activePasses, activeCode: ticket?.code }));
  } catch { /* Storage is optional on restricted browsers. */ }
}

export const useKiosk = create(set => ({
  cart:[],ticket:null,passes:[],profile:blankProfile(),accountId:null,shoppingReady:false,sessionVersion:0,reminderBlocked:false,
  authorize:(accountId,carryGuest=false)=>set(state=>{
    if(state.shoppingReady && state.accountId===accountId)return state;
    const saved=readShopping(accountId);
    const guest=carryGuest&&!state.accountId?(state.shoppingReady?state:readShopping(null)):null;
    const cart=guest?.cart.length&&saved.cart.length
      ?[...saved.cart,...guest.cart.filter(g=>!saved.cart.some(s=>s.key===g.key))]
      :(guest?.cart.length?guest.cart:saved.cart);
    return {accountId,shoppingReady:true,profile:blankProfile(),ticket:guest?.ticket||saved.ticket,
      passes:guest?.passes.length?guest.passes:saved.passes,cart,
      sessionVersion:state.sessionVersion+1};
  }),
  finishPass:(ticket,submitted)=>set(state=>{
    const quantities=new Map(submitted.map(item=>[item.key,item.quantity]));
    const cart=state.cart.map(item=>({...item,quantity:item.quantity-(quantities.get(item.key)||0)})).filter(item=>item.quantity>0);
    return {cart,ticket,passes:[...state.passes.filter(row=>row.code!==ticket.code),ticket]};
  }),
  updatePassStatuses:updates=>set(state=>{
    if(!updates.size)return state;
    const revise=pass=>{
      const status=updates.get(pass.code);
      if(status==='unavailable'||(pass.restored&&pass.owner==='guest'&&status&&!activeStatuses.includes(status)))return null;
      return status&&status!==pass.status?{...pass,status}:pass;
    };
    const passes=state.passes.map(revise).filter(Boolean);
    const ticket=state.ticket?revise(state.ticket):null;
    if(ticket===state.ticket&&passes.length===state.passes.length&&passes.every((pass,index)=>pass===state.passes[index]))return state;
    return {passes,ticket};
  }),
  openTicket:ticket=>set({ticket}),
  setProfile:profile => set({ profile }),
  reset:(keepGuestBills=false) => set(state=>({cart:[],ticket:null,passes:keepGuestBills?state.passes.filter(row=>row.owner==='guest'):[],
    profile:blankProfile(),accountId:null,shoppingReady:true,sessionVersion:state.sessionVersion+1})),
  add:(product,rawVariant = '',quantity = 1000,rawSellUnit = '') => set(state => {
    const variant = rawVariant || '';
    const unitKey = rawSellUnit || '';
    const key = product._id + ':' + variant + ':' + unitKey;
    const vk = effectiveStockVariant(product, variant) || 'base';
    let baseStock = product.stock?.[vk] || 0;
    if (!variant && !requiresVariantSelection(product) && baseStock <= 0 && (product?.available || 0) > 0) {
      baseStock = product.available;
    }
    const unit = unitKey ? (product.sellingUnits || []).find(u => u.key === unitKey && u.active !== false) : null;
    if (unitKey && !unit) return state;
    const stock = product.sealedPackTracking
      ? (unitKey ? (product.packStock?.[vk]?.packs?.[unitKey] || 0) * 1000 : (product.packStock?.[vk]?.loose || 0))
      : (unit ? Math.floor((baseStock * 1000) / unit.conversion) : baseStock);
    if(stock<1||quantity<1)return state;
    const item = state.cart.find(item => item.key === key);
    return { cart:item ? state.cart.map(row => row.key === key ? { ...row,quantity:Math.min(row.quantity + quantity,stock) } : row)
      : [...state.cart,{ key,product,variant,sellUnit:unitKey,quantity:Math.min(quantity,stock) }] };
  }),
  quantity:(key,quantity) => set(state => ({ cart:state.cart.map(item => item.key === key ? { ...item,quantity } : item).filter(item => item.quantity > 0) })),
}));
useKiosk.subscribe((state, previous) => {
  if (state.shoppingReady && (!previous.shoppingReady || state.cart !== previous.cart || state.ticket !== previous.ticket ||
      state.passes !== previous.passes || state.accountId !== previous.accountId)) saveShopping(state);
});

export const useMessages = create(set => ({
  items:[],
  remove:id => set(state => ({ items:state.items.filter(item => item.id !== id) })),
  add:(message,type = 'success',options={}) => {
    const duplicate = useMessages.getState().items.some(row=>options.key?row.key===options.key:row.message===message&&row.type===type);
    if (!duplicate || (!options.key && ['product-added','favourite-added','qr-scan'].includes(type))) {
      emitFeedback(type,{priority:options.priority,dedupe:options.key,desktop:options.desktop});
    }
    if (duplicate) return;
    const id = Date.now() + Math.random();
    const duration=type==='critical'||type==='error'?8500:type==='warning'?6500:4200;
    set(state => ({ items:[...state.items.slice(-2),{ id,message,type,...options,duration }] }));
    setTimeout(() => useMessages.getState().remove(id),duration);
  },
}));
export const message = (value,type,options) => useMessages.getState().add(value,type,options);
