import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useSession, useSettings } from '../../hooks/retail.js';
import { useCompactStore } from '../../hooks/store-app.js';
import { useAnimationQuality } from '../../hooks/use-animation-quality.js';
import { cancelSiaAction, useSia } from '../../store/sia.js';
import { triggerHaptic } from '../../services/platform.js';
import { SiaAvatar } from './sia-avatar.jsx';
import '../../styles/sia.css';
import { monitorDuration } from '../../services/measurement.js';

const Panel = lazy(async () => {
  const start = performance.now();
  const panel = await import('../../features/sia-chat.jsx');
  monitorDuration('sia', performance.now() - start);
  return panel;
});
let introduced = false;

export default function SiaLauncher() {
  const opened = useSia(state => state.opened);
  const minimized = useSia(state => state.minimized);
  const status = useSia(state => state.status);
  const voiceState = useSia(state => state.voiceState);
  const compact = useCompactStore();
  const { pathname } = useLocation();
  const compactDock = compact && pathname === '/';
  const settings = useSettings();
  const quality = useAnimationQuality(settings.data?.experience);
  const motionEnabled = quality.resolved !== 'disabled';
  const [ready, setReady] = useState(false);
  const [intro, setIntro] = useState(null);
  const session = useSession();
  const account = session.data?._id || null;
  const previous = useRef(undefined);
  useEffect(() => {
    const reveal = () => setReady(true);
    window.addEventListener('smartmart-startup-ready', reveal);
    if (!window.smartmartStartup || window.smartmartStartup.isDismissed()) reveal();
    return () => window.removeEventListener('smartmart-startup-ready', reveal);
  }, []);
  useEffect(() => {
    if (!ready || settings.isPending) return;
    if (opened || !motionEnabled) {
      introduced = true;
      setIntro(false);
    } else if (intro === null) {
      setIntro(!introduced);
      introduced = true;
    }
  }, [intro, motionEnabled, opened, ready, settings.isPending]);
  useEffect(() => {
    if (!session.isSuccess) return;
    const last = previous.current;
    if (last !== undefined && last !== account) {
      cancelSiaAction();
      useSia.getState().clear();
    }
    previous.current = account;
  }, [account, session.isSuccess]);
  useEffect(() => {
    const reset = () => {
      cancelSiaAction();
      useSia.getState().clear();
    };
    window.addEventListener('smartmart-kiosk-reset', reset);
    return () => window.removeEventListener('smartmart-kiosk-reset', reset);
  }, []);
  useEffect(() => {
    if (!status || opened) return;
    const timer = setTimeout(() => { if (useSia.getState().status === status) useSia.setState({ status: '' }); }, 5500);
    return () => clearTimeout(timer);
  }, [status, opened]);
  return <>
    <div className="sia-entry" data-compact-dock={compactDock || undefined} hidden={!ready || intro === null || opened}>
      {status && <span className="sia-entry-status" role="status">{status}</span>}
      <button className="sia-launcher" type="button" aria-haspopup="dialog" aria-expanded={opened}
        data-sia-motion={motionEnabled || undefined} data-sia-intro={intro || undefined}
        data-sia-voice={['listening', 'starting', 'speaking'].includes(voiceState) ? voiceState : undefined}
        aria-label={minimized ? 'Resume SIA chat' : 'Open SIA shopping assistant'}
        onAnimationEnd={event => { if (event.animationName === 'sia-avatar-arrive') setIntro(false); }}
        onClick={() => { triggerHaptic('light', { enabled: motionEnabled && compact }); setIntro(false); useSia.getState().open(); }}>
        <SiaAvatar compact state={['listening', 'speaking'].includes(voiceState) ? voiceState : 'idle'}/>
        <span className="sia-launcher-label"><strong>Ask SIA</strong><small>Shopping assistant</small></span>
      </button>
    </div>
    {(opened || minimized) && <Suspense fallback={opened ? <aside className="sia-loading" role="status">Opening SIA…</aside> : null}><Panel/></Suspense>}
  </>;
}
