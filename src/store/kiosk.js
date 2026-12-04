import { create } from 'zustand';
import { emitFeedback } from '../services/feedback.js';

export const blankProfile = () => ({ favourites:[], shoppingList:[], recentlyViewed:[], shoppingItems:[] });
export const useKiosk = create(set => ({
  cart:[],ticket:null,passes:[],profile:blankProfile(),accountId:null,sessionVersion:0,reminderBlocked:false,
  authorize:(accountId,carryGuest=false)=>set(state=>{
    if(state.accountId===accountId)return state;
    const continuing=carryGuest&&!state.accountId;
    return {accountId,profile:blankProfile(),ticket:null,passes:continuing?state.passes:[],
      cart:continuing?state.cart:[],sessionVersion:state.sessionVersion+1};
  }),
  setTicket:ticket=>set(state=>({ticket,passes:[...state.passes.filter(row=>row.code!==ticket.code),ticket]})),
  openTicket:ticket=>set({ticket}),
  setProfile:profile => set({ profile }),
  reset:(keepGuestBills=false) => set(state=>({cart:[],ticket:null,passes:keepGuestBills?state.passes.filter(row=>row.owner==='guest'):[],
    profile:blankProfile(),accountId:null,sessionVersion:state.sessionVersion+1})),
  clearCart:() => set({ cart:[] }),
  add:(product,variant = '',quantity = 1000) => set(state => {
    const key = product._id + ':' + variant;
    const stock = product.stock?.[variant || 'base'] || 0;
    if(stock<1||quantity<1)return state;
    const item = state.cart.find(item => item.key === key);
    return { cart:item ? state.cart.map(row => row.key === key ? { ...row,quantity:Math.min(row.quantity + quantity,stock) } : row)
      : [...state.cart,{ key,product,variant,quantity:Math.min(quantity,stock) }] };
  }),
  quantity:(key,quantity) => set(state => ({ cart:state.cart.map(item => item.key === key ? { ...item,quantity } : item).filter(item => item.quantity > 0) })),
}));
export const useMessages = create(set => ({
  items:[],
  remove:id => set(state => ({ items:state.items.filter(item => item.id !== id) })),
  add:(message,type = 'success',options={}) => {
    if(useMessages.getState().items.some(row=>options.key?row.key===options.key:row.message===message&&row.type===type))return;
    emitFeedback(type,{priority:options.priority,dedupe:options.key,desktop:options.desktop});
    const id = Date.now() + Math.random();
    const duration=type==='critical'||type==='error'?8500:type==='warning'?6500:4200;
    set(state => ({ items:[...state.items.slice(-2),{ id,message,type,...options,duration }] }));
    setTimeout(() => useMessages.getState().remove(id),duration);
  },
}));
export const message = (value,type,options) => useMessages.getState().add(value,type,options);
