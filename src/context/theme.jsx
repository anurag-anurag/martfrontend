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
  useEffect(() => { if (data) window.smartmartStartup?.storeReady(data); }, [data]);
  const feedback=useCustomerFeedback(state=>state.personal);
  useEffect(()=>installFeedbackUnlock(),[]);
  useEffect(()=>{configureFeedback('customer',data?.notificationDefaults,feedback);},[data?.notificationDefaults,feedback]);
  return <Theme.Provider value={{
    current: () => window.smartmartTheme?.current() || 'system',
    set: value => window.smartmartTheme?.set(value),
  }}><MotionConfig reducedMotion="user">{children}</MotionConfig></Theme.Provider>;
}
