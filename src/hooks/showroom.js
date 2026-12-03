import { retailDay } from '../../Shared/pricing.mjs';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';

export function useShowroomLive() {
  const client=useQueryClient();
  useEffect(()=>{
    const socket=io('/showroom');
    const catalogue=()=>client.invalidateQueries({queryKey:['catalog']});
    const policy=()=>{
      void client.invalidateQueries({queryKey:['settings']});
      void catalogue();
      void client.invalidateQueries({queryKey:['customer']});
    };
    socket.on('connect',policy);
    socket.on('experience:changed',policy);
    socket.on('catalogue:changed',catalogue);
    let day=retailDay(new Date(),client.getQueryData(['settings'])?.timezone);
    const boundary=setInterval(()=>{
      const next=retailDay(new Date(),client.getQueryData(['settings'])?.timezone);
      if(day!==next){day=next;void catalogue();}
    },30000);
    return ()=>{clearInterval(boundary);socket.disconnect();};
  },[client]);
}

export function ShowroomUpdates() {
  useShowroomLive();
  return null;
}
