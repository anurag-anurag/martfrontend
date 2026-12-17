import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const HeroShowcase = lazy(() => import('../../features/hero-showcase-3d.jsx'));

export function ShowroomStage({ quality, paused, assetKey, poster }) {
  const stageRef = useRef(null);
  const [requested, setRequested] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!quality?.hero3D || requested) return undefined;
    const stage = stageRef.current;
    const activate = () => setRequested(true);
    if (!window.IntersectionObserver) {
      activate();
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) activate();
    }, { rootMargin: '120px' });
    observer.observe(stage);
    return () => observer.disconnect();
  }, [quality?.hero3D, requested]);

  const showModel = requested && quality?.hero3D && !failed;
  return <div ref={stageRef} className="showroom-vignette" aria-hidden="true" data-has-poster={poster ? "" : undefined} data-scene-ready={showModel && ready ? '' : undefined}>
    <div className="showroom-poster" />
    {poster && <img className="store-hero-poster" alt="" src={poster} width={400} height={400} decoding="async"/>}
    {showModel && <Suspense fallback={null}>
      <HeroShowcase quality={quality} assetKey={assetKey} paused={paused} onReady={() => setReady(true)} onFallback={() => setFailed(true)} />
    </Suspense>}
  </div>;
}
