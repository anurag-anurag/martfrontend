import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Music2 } from 'lucide-react';
import { message } from '../../store/kiosk.js';

const preference = 'surya-background-music';
const track = '/media/store-ambience.wav';
const Music = createContext(null);

export const useBackgroundMusic = () => useContext(Music);

function optedIn() {
  try { return localStorage.getItem(preference) === 'enabled'; } catch { return false; }
}

export function BackgroundMusic({children}) {
  const audio = useRef(null);
  const enabled = useRef(optedIn());
  const speech = useRef(false);
  const backgroundPause = useRef(false);
  const operation = useRef(0);
  const [audible,setAudible] = useState(enabled.current);

  const sync = useRef(null);
  sync.current = (userGesture = false) => {
    const player=audio.current;
    const revision=++operation.current;
    if(!player)return;
    if(!enabled.current||speech.current||document.hidden||backgroundPause.current){
      player.pause();
      return;
    }
    if(!player.getAttribute('src')||player.error)player.src=track;
    void player.play().then(()=>{
      if(revision===operation.current)setAudible(true);
    }).catch(error=>{
      if(revision!==operation.current)return;
      setAudible(false);
      if(userGesture&&error.name!=='AbortError')message('Background music could not start. Tap to retry.','information');
    });
  };

  useEffect(()=>{
    const player=audio.current;
    const visibility = () => {
      sync.current();
    };
    const appState = (event) => {
      backgroundPause.current = event.detail?.active === false;
      if (backgroundPause.current) player.pause();
      else sync.current();
    };
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('smartmart-app-state',appState);
    sync.current();
    return ()=>{
      operation.current++;
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('smartmart-app-state',appState);
      player.pause();
      if(player.hasAttribute('src')){
        player.removeAttribute('src');
        player.load();
      }
    };
  },[]);

  function toggle() {
    enabled.current=!audible;
    setAudible(enabled.current);
    try { localStorage.setItem(preference, enabled.current?'enabled':'muted'); } catch { /* Device preference is optional. */ }
    sync.current(true);
  }
  const setSpeech = useRef(active=>{
    if(speech.current===active)return;
    speech.current=active;
    sync.current();
  });

  return <Music.Provider value={{audible,toggle,setSpeech:setSpeech.current}}>
    {children}
    <audio ref={audio} loop preload="none" data-store-ambience hidden/>
  </Music.Provider>;
}

export function BackgroundMusicButton({ showLabel = false, language = 'en' }) {
  const music=useBackgroundMusic();
  if(!music)return null;
  const label = language === 'hi'
    ? (music.audible ? 'बैकग्राउंड संगीत बंद करें' : 'बैकग्राउंड संगीत चालू करें')
    : (music.audible ? 'Mute Background Music' : 'Unmute Background Music');
  return <button type="button" className="icon-button header-icon store-music-toggle" aria-label={label} title={label} data-playing={music.audible||undefined} onClick={music.toggle}><Music2 size={19} aria-hidden="true"/>{showLabel && <span>{label}</span>}</button>;
}
