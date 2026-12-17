import { lazy, Suspense, useEffect, useRef, useState } from 'react';

const EmblemScene = lazy(() => import('../../features/staff-emblem-scene.jsx'));

export function StaffEmblem({ quality }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const enabled = quality?.hero3D;
  useEffect(() => {
    if (!enabled || visible) return undefined;
    if (!window.IntersectionObserver) {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(true);
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [enabled, visible]);
  return <div ref={ref} className="staff-depth-emblem" aria-hidden="true">
    {enabled&&visible&&<Suspense fallback={null}><EmblemScene dpr={quality.dpr} renderHost={ref}/></Suspense>}
  </div>;
}
