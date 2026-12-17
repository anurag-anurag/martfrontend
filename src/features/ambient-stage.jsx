import { useEffect, useRef } from 'react';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Scene,
  WebGLRenderer,
} from 'three';

export default function AmbientStage({ quality }) {
  const hostRef = useRef(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container || !quality?.hero3D || !quality?.particles) return undefined;

    let renderer;
    try {
      renderer = new WebGLRenderer({
        alpha: true,
        antialias: false,
        powerPreference: 'low-power',
      });
    } catch {
      return undefined;
    }

    let disposed = false;
    let frameId = null;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    renderer.setPixelRatio(Math.min(quality.dpr || 1, 1.25));
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.className = 'size-full pointer-events-none select-none';
    container.append(renderer.domElement);

    const scene = new Scene();
    const camera = new PerspectiveCamera(42, 1, 0.1, 30);
    camera.position.z = 5;

    const count = Math.min(80, quality.particles);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [new Color(0xe7be74), new Color(0xc789eb), new Color(0xd99b4e)];

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 6;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    const material = new PointsMaterial({
      size: 0.042,
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const points = new Points(geometry, material);
    scene.add(points);

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const onPointer = (event) => {
      pointer.tx = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.45;
      pointer.ty = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.3;
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const onVisibility = () => {
      if (!document.hidden && !disposed && frameId === null) schedule();
    };
    document.addEventListener('visibilitychange', onVisibility);

    let elapsed = 0;
    let last = performance.now();
    const tick = (now) => {
      frameId = null;
      if (disposed || document.hidden) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      points.rotation.y = elapsed * 0.025 + pointer.x;
      points.rotation.x = Math.sin(elapsed * 0.25) * 0.06 - pointer.y;
      renderer.render(scene, camera);
      schedule();
    };
    const schedule = () => {
      if (!disposed && !document.hidden && frameId === null) {
        frameId = requestAnimationFrame(tick);
      }
    };

    resize();
    schedule();

    return () => {
      disposed = true;
      if (frameId !== null) cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [quality?.hero3D, quality?.particles, quality?.dpr]);

  return <div ref={hostRef} className="store-ambient-canvas" aria-hidden="true" />;
}
