import { createContext, useContext, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { configureFeedback,installFeedbackUnlock,useCustomerFeedback } from '../services/feedback.js';
import { MotionConfig } from 'framer-motion';
import { sessionKey } from '../services/api.js';
import { clearCustomerCache,useSettings,watchCustomerReset } from '../hooks/retail.js';

const Theme = createContext(null);

export const useTheme = () => useContext(Theme);

export function ThemeProvider({ children }) {
  const client = useQueryClient();
  useEffect(() => {
    const stopWatching=watchCustomerReset(client);
    const clear = event => {
      const scope=event.detail;
      if(scope==='customer'){clearCustomerCache(client);window.dispatchEvent(new Event('smartmart-kiosk-reset'));return;}
      client.setQueryData(sessionKey(scope),null);
      client.removeQueries({predicate:query=>query.queryKey[0]===(scope==='staff'?'admin':'customer')});
    };
    window.addEventListener('smartmart-session-ended',clear);
    return () => {stopWatching();window.removeEventListener('smartmart-session-ended',clear);};
  },[client]);
  const { data } = useSettings();
  useEffect(() => { if (data) window.smartmartStartup?.publish(data); }, [data]);
  const feedback=useCustomerFeedback(state=>state.personal);
  useEffect(()=>installFeedbackUnlock(),[]);
  useEffect(()=>{configureFeedback('customer',data?.notificationDefaults,feedback);},[data?.notificationDefaults,feedback]);
  const fallback = data?.theme || 'system';
  const read = () => {
    try { return localStorage.getItem('smartmart-theme') || fallback; } catch { return fallback; }
  };
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)');
    const update = () => {
      const value = read();
      document.documentElement.dataset.theme = value === 'dark' || (value === 'system' && media.matches) ? 'dark' : 'light';
      document.documentElement.classList.toggle('dark', document.documentElement.dataset.theme === 'dark');
      document.documentElement.dataset.preference = value;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content',document.documentElement.dataset.theme==='dark'?'#100E16':'#F8F5EF');
    };
    const sync = event => { if(event.key==='smartmart-theme') update(); };
    update();
    media.addEventListener('change',update);
    window.addEventListener('store-theme',update);
    window.addEventListener('storage',sync);
    return () => {
      media.removeEventListener('change',update);
      window.removeEventListener('store-theme',update);
      window.removeEventListener('storage',sync);
    };
  });
  return <Theme.Provider value={{ current:read,set:value => {
    localStorage.setItem('smartmart-theme',value);
    window.dispatchEvent(new Event('store-theme'));
  } }}><MotionConfig reducedMotion="user">{children}</MotionConfig></Theme.Provider>;
}
