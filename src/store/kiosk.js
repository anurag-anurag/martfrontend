import { create } from 'zustand';
import { emitFeedback } from '../services/feedback.js';

export const blankProfile = () => ({ favourites:[], shoppingList:[], recentlyViewed:[], shoppingItems:[] });
export const useKiosk = create(set => ({
  cart:[],ticket:null,passCodes:[],profile:blankProfile(),accountId:null,sessionVersion:0,reminderBlocked:false,
  authorize:(accountId,carryGuest=false)=>set(state=>{
    if(state.accountId===accountId)return state;
    const continuing=carryGuest&&!state.accountId;
    return {accountId,profile:blankProfile(),ticket:null,passCodes:continuing?state.passCodes:[],
      cart:continuing?state.cart:[],sessionVersion:state.sessionVersion+1};
  }),
  setTicket:ticket=>set(state=>({ticket,passCodes:[...state.passCodes,ticket.code]})),
  setProfile:profile => set({ profile }),
  reset:() => set(state=>({cart:[],ticket:null,passCodes:[],profile:blankProfile(),accountId:null,sessionVersion:state.sessionVersion+1})),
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
    if(options.key&&useMessages.getState().items.some(row=>row.key===options.key))return;
    emitFeedback(type,{priority:options.priority,dedupe:options.key,desktop:options.desktop});
    const id = Date.now() + Math.random();
    set(state => ({ items:[...state.items.slice(-3),{ id,message,type,...options }] }));
    setTimeout(() => useMessages.getState().remove(id),4200);
  },
}));
export const message = (value,type,options) => useMessages.getState().add(value,type,options);
