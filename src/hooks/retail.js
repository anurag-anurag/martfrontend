import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, send,sessionKey } from '../services/api.js';
import { readPublicCache, writePublicCache } from '../services/runtime.js';
import { message, useKiosk } from '../store/kiosk.js';

import { defaultExperience } from '../constants/experience.js';

export const defaultSettings = {
  name:document.documentElement.dataset.defaultStoreName||'Surya General Store',currency:'INR',theme:'system',locale:'en',kioskMinutes:0,experience:defaultExperience,
  unitPricing:{multiUnitSelling:true,autoPackConversion:true,autoQuantityOffers:true,showPackSavings:true,showOfferSuggestions:true,customerUnitSelection:true},
};

export const useSettings = () => useQuery({
  queryKey:['settings'],
  queryFn:async ({signal}) => {
    const data = await (window.smartmartStartup?.takeSettings() ?? api('/settings',{signal}));
    writePublicCache('settings', data);
    return data;
  },
  initialData: () => readPublicCache('settings'),
  initialDataUpdatedAt: 0,
  select: settings => window.smartmartStartup?.normalizeSettings(settings) ?? settings,
  retry:false,
});

const resetKey='smartmart-kiosk-end';
const revokeKey='smartmart-kiosk-revoking';
export function clearCustomerCache(client) {
  const customerSession=sessionKey('customer');
  void client.cancelQueries({queryKey:customerSession,exact:true});
  useKiosk.getState().reset();
  client.setQueryData(customerSession,null);
  client.removeQueries({predicate:query=>query.queryKey[0]==='customer'||query.queryKey[1]==='ticket'||query.queryKey[1]==='saved'});
}
export function watchCustomerReset(client) {
  const listener=event=>{
    if(event.key===resetKey){clearCustomerCache(client);window.dispatchEvent(new Event('smartmart-kiosk-reset'));}
  };
  window.addEventListener('storage',listener);
  return ()=>window.removeEventListener('storage',listener);
}
export const useSession = () => {
  const key=sessionKey();
  return useQuery({queryKey:key,staleTime:30000,queryFn:async({signal})=>{
    if(key[1]==='customer'&&localStorage.getItem(revokeKey)){
      try{await send('/auth/logout');localStorage.removeItem(revokeKey);}catch{return null;}
    }
    return api('/auth/session',{signal});
  }});
};


export function useLogout() {
  const queryClient = useQueryClient();
  return async () => {
    const key=sessionKey();
    if(key[1]==='customer'){
      localStorage.setItem(revokeKey,'1');
      clearCustomerCache(queryClient);
      localStorage.setItem(resetKey,Date.now()+':'+Math.random());
    }
    queryClient.setQueryData(key,null);
    try {
      await send('/auth/logout');
      if(key[1]==='customer')localStorage.removeItem(revokeKey);
      queryClient.removeQueries({ predicate:query => query.queryKey[0] === (key[1]==='staff'?'admin':'customer') });
      queryClient.setQueryData(key,null);
    } catch (error) {
      message(error.message,'error');
      if (error && typeof error === 'object') error._toasted = true;
      throw error;
    }
  };
}

export async function upload(file, adjust = null, { detailed = false } = {}) {
  const body = new FormData();
  if (adjust) body.set('adjust', JSON.stringify(adjust));
  body.set('image', file);
  const result = await send('/admin/uploads', body);
  return detailed ? result : result.path;
}

export async function reprocessPhoto(path, adjust) {
  return api('/admin/uploads/reprocess', {
    method: 'POST',
    body: { path, adjust },
  });
}

export function useAdmin(key, path, enabled = true,refetchInterval) {
  return useQuery({ queryKey:['admin',key,path],queryFn:({signal}) => api(path,{signal}),enabled,refetchInterval });
}

export function useAction() {
  const queryClient = useQueryClient();
  return async (work,label = 'Saved',type='success') => {
    try {
      const result = await work();
      await Promise.all([queryClient.invalidateQueries({queryKey:['admin']}),queryClient.invalidateQueries({queryKey:['catalog']}),queryClient.invalidateQueries({queryKey:['settings']})]);
      if (label) message(label,type);
      return result;
    } catch (error) {
      message(error.message,'error');
      if (error && typeof error === 'object') error._toasted = true;
      throw error;
    }
  };
}
