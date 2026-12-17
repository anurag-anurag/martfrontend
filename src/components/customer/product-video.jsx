import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useIsPresent } from 'framer-motion';
import { ExternalLink, X } from 'lucide-react';
import { api, parameters } from '../../services/api.js';
import { monitorAction, monitorDuration } from '../../services/measurement.js';
import { phrase } from '../../utils/kiosk.js';
import { useSia } from '../../store/sia.js';
import { loadYouTubePlayer } from './youtube-player.js';
import '../../styles/product-video.css';

const idPattern = /^[A-Za-z0-9_-]{11}$/;
const threshold = .65;
const noVideos = [];
const automaticAllowed = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData;

export function useProductVideos(productId, variant) {
  const response = useQuery({
    queryKey: ['product-videos', productId, variant],
    queryFn: ({ signal }) => api('/catalog/products/' + productId + '/videos?' + parameters({ variant }), { signal }),
    retry: false, refetchOnWindowFocus: false,
    staleTime: 5 * 60_000,
    refetchInterval: query => query.state.data?.pending ? 1100 : false,
    select: data => data.pending ? noVideos : data.items?.filter(video => idPattern.test(video?.id || '')) || noVideos,
  });
  return response.data || noVideos;
}

function useVideoVisibility(frame, id) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = frame.current;
    if (!id || !element) return;
    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= threshold), { threshold: [0, threshold, 1] });
      observer.observe(element);
      return () => observer.disconnect();
    }
    const measure = () => {
      const box = element.getBoundingClientRect();
      const scrollBox = element.closest('.dialog-scroll')?.getBoundingClientRect();
      const width = Math.max(0, Math.min(box.right, innerWidth, scrollBox?.right ?? innerWidth) - Math.max(box.left, 0, scrollBox?.left ?? 0));
      const height = Math.max(0, Math.min(box.bottom, innerHeight, scrollBox?.bottom ?? innerHeight) - Math.max(box.top, 0, scrollBox?.top ?? 0));
      setVisible(box.height > 0 && box.width > 0 && width * height >= box.height * box.width * threshold);
    };
    measure();
    window.addEventListener('scroll', measure, { capture: true, passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure, true);
      window.removeEventListener('resize', measure);
    };
  }, [frame, id]);
  return visible;
}

export const ProductVideo = forwardRef(function ProductVideo({ videos, source, locale, request, onClose, onUnavailable, animated }, ref) {
  const present = useIsPresent();
  const t = (en, hi) => phrase(locale, en, hi);
  return (
    <motion.section
      ref={ref}
      className="product-video"
      aria-label={t('Product video', 'उत्पाद वीडियो')}
      aria-hidden={present ? undefined : true}
      initial={animated ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      exit={animated ? { opacity: 0 } : undefined}
      transition={{ duration: animated ? (present ? .24 : .16) : 0 }}
    >
      {present && <>
        <header className="product-video-header">
          <h3>{t('Product video', 'उत्पाद वीडियो')}</h3>
          <button type="button" className="product-video-close" aria-label={t('Close product video', 'वीडियो बंद करें।')} title={t('Close product video', 'वीडियो बंद करें।')} onClick={onClose}>
            <X size={19} aria-hidden="true" />
          </button>
        </header>
        <ProductVideoPlayer key={source} videos={videos} locale={locale} request={request} onUnavailable={onUnavailable} />
      </>}
    </motion.section>
  );
});

function ProductVideoPlayer({ videos, locale, request, onUnavailable }) {
  const t = (en, hi) => phrase(locale, en, hi);
  const [candidate, setCandidate] = useState(0);
  const [activated, setActivated] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [surface, setSurface] = useState(true);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const frame = useRef(null);
  const instance = useRef(null);
  const manualPause = useRef(false);
  const automaticPause = useRef(false);
  const handled = useRef(null);
  const siaOpen = useSia(state => state.opened);
  const video = videos[candidate];
  const id = video?.id;
  const visible = useVideoVisibility(frame, id);
  const canPlay = visible && surface && !siaOpen;

  useLayoutEffect(() => {
    if (!id) onUnavailable();
  }, [id, onUnavailable]);

  useEffect(() => {
    if (!id || !frame.current) return;
    const pane = frame.current.closest('dialog');
    const sync = (event) => {
      const appInactive = event?.type === 'smartmart-app-state' && event.detail?.active === false;
      const dialogs = document.querySelectorAll('dialog[open]');
      setSurface(!document.hidden && !appInactive && (!pane || dialogs[dialogs.length - 1] === pane));
    };
    const observer = typeof MutationObserver === 'function' ? new MutationObserver(() => sync()) : null;
    observer?.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('smartmart-app-state', sync);
    sync();
    return () => { observer?.disconnect(); document.removeEventListener('visibilitychange', sync); window.removeEventListener('smartmart-app-state', sync); };
  }, [id]);

  useEffect(() => {
    if (canPlay && id) setActivated(true);
  }, [canPlay, id]);

  useEffect(() => {
    if (!request || !id || handled.current === request || !['open', 'play'].includes(request.command)) return;
    frame.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [id, request]);

  useLayoutEffect(() => {
    if (!id || !activated || !frame.current) return;
    const host = frame.current;
    setReady(false);
    setPlaying(false);
    let live = true;
    const started = performance.now();
    let measuredStart = false;
    let timeout;
    let player;
    let iframe;
    const fail = () => {
      if (!live) return;
      live = false;
      setReady(false); setPlaying(false);
      monitorAction('video-error');
      setCandidate(index => index + 1);
    };
    loadYouTubePlayer().then(api => {
      if (!live) return;
      iframe = document.createElement('iframe');
      const url = new URL('https://www.youtube-nocookie.com/embed/' + id);
      url.search = new URLSearchParams({ enablejsapi: '1', origin: location.origin, playsinline: '1', autoplay: '0', rel: '0', hl: locale === 'hi' ? 'hi' : 'en' });
      iframe.src = url.href;
      iframe.title = 'YouTube · ' + video.title;
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = 'strict-origin-when-cross-origin';
      host.append(iframe);
      timeout = setTimeout(fail, 14000);
      player = new api.Player(iframe, {
        events: {
          onReady: event => {
            if (!live) return;
            clearTimeout(timeout);
            event.target.mute();
            instance.current = event.target;
            monitorDuration('youtube', performance.now() - started);
            setReady(true); setAutoplayBlocked(false);
          },
          onStateChange: event => {
            if (!live) return;
            setPlaying(event.data === 1);
            if (event.data === 2 && !automaticPause.current) manualPause.current = true;
            if (event.data === 0) manualPause.current = true;
            if (event.data === 1) {
              if (!measuredStart) { monitorAction('video-start'); measuredStart = true; }
              setAutoplayBlocked(false);
            }
          },
          onAutoplayBlocked: () => { if (live) setAutoplayBlocked(true); },
          onError: event => {
            if (event.data === 153) {
              if (live) { live = false; setCandidate(Number.MAX_SAFE_INTEGER); }
            } else fail();
          },
        },
      });
    }).catch(() => {
      if (live) { live = false; setCandidate(Number.MAX_SAFE_INTEGER); }
    });
    return () => {
      live = false;
      clearTimeout(timeout);
      instance.current?.pauseVideo();
      instance.current = null;
      player?.destroy?.();
      iframe?.remove();
    };
  }, [id, activated, locale, video?.title]);

  useEffect(() => {
    const player = instance.current;
    if (!ready || !player) return;
    if (!canPlay && playing) {
      automaticPause.current = true;
      player.pauseVideo();
    }
    if (request && request !== handled.current) {
      if (!canPlay && ['open', 'play', 'unmute'].includes(request.command)) return;
      handled.current = request;
      if (request.command === 'pause') { manualPause.current = true; player.pauseVideo(); }
      if (request.command === 'mute') { player.mute(); }
      if (request.command === 'unmute') { player.unMute(); }
      if (request.command === 'play') {
        manualPause.current = false;
        automaticPause.current = false;
        player.mute();
        player.playVideo();
      }
      if (request.command !== 'open') return;
    }
    if (canPlay && !playing && !manualPause.current && !autoplayBlocked && automaticAllowed()) {
      automaticPause.current = false;
      player.mute();
      player.playVideo();
    }
  }, [autoplayBlocked, canPlay, playing, ready, request]);

  if (!id) return null;
  return <>
    <div className="product-video-frame" ref={frame}/>
    <div className="product-video-toolbar">
      <a className="text-button" href={'https://www.youtube.com/watch?v=' + id} target="_blank" rel="noopener noreferrer">
        {t('Watch on YouTube', 'YouTube पर देखें')} <ExternalLink size={14}/>
      </a>
    </div>
    <p className="text-sm text-muted">{video.title} · {video.channel}</p>
  </>;
}
