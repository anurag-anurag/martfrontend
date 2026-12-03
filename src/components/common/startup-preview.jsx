import { useLayoutEffect,useRef,useState } from 'react';
import { useAnimate } from 'framer-motion/mini';
import { MonitorPlay,X } from 'lucide-react';

export function StartupPreviewButton({ settings }) {
  const [preview,setPreview] = useState(null);
  return <>
    <button type="button" className="secondary" onClick={() => setPreview(settings)}><MonitorPlay size={17}/> Preview Loading Screen</button>
    {preview && <StartupPreview settings={preview} onClose={() => setPreview(null)}/>}
  </>;
}

function StartupPreview({ settings,onClose }) {
  const [,animate] = useAnimate();
  const [theme,setTheme] = useState(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  const dialog = useRef(null);
  const container = useRef(null);
  const savedTheme = useRef(theme);
  useLayoutEffect(() => {
    const element = window.smartmartStartup?.preview(settings,savedTheme.current);
    const dialogElement = dialog.current;
    if (element) container.current.append(element);
    dialogElement.showModal();
    const motion = element && !element.hasAttribute('data-motion-off') && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? animate(element.querySelector('.startup-ambient'), {opacity:[.74,.97]}, {duration:1.6,ease:'easeInOut'}) : null;
    return () => { motion?.stop(); element?.remove(); dialogElement.close(); };
  },[settings,animate]);
  useLayoutEffect(() => {
    savedTheme.current = theme;
    const element = container.current.firstElementChild;
    if (element) element.dataset.previewTheme = theme;
  },[theme]);

  return <dialog ref={dialog} aria-label="Loading screen preview" className="startup-preview" data-theme={theme}
    onCancel={event => {event.preventDefault();onClose();}}>
    <div ref={container}></div>
    <div className="startup-preview-controls" aria-label="Preview appearance">
      <button type="button" aria-pressed={theme==='light'} onClick={() => setTheme('light')}>Light</button>
      <button type="button" aria-pressed={theme==='dark'} onClick={() => setTheme('dark')}>Dark</button>
      <button type="button" aria-label="Close preview" onClick={onClose}><X size={18}/></button>
    </div>
  </dialog>;
}
