import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, send,sessionKey } from '../services/api.js';
import { message, useKiosk } from '../store/kiosk.js';

import { defaultExperience } from '../constants/experience.js';

export const defaultSettings = { name:document.documentElement.dataset.defaultStoreName||'Surya General Store',currency:'INR',theme:'system',locale:'en',kioskMinutes:5,experience:defaultExperience };

export const useSettings = () => useQuery({ queryKey:['settings'],
  queryFn:({signal}) => window.smartmartStartup?.takeSettings() ?? api('/settings',{signal}),retry:false });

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
      throw error;
    }
  };
}

export async function upload(file) {
  const body = new FormData();
  body.set('image',file);
  return (await send('/admin/uploads',body)).path;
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
      throw error;
    }
  };
}
