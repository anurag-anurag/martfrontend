import { useEffect, useRef, useState } from 'react';
import {
  AmbientLight,
  BoxGeometry,
  Color,
  DirectionalLight,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RingGeometry,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { StoreShimmer } from '../components/customer/storefront-visuals.jsx';

function disposeObject(root) {
  root.traverse((child) => {
    child.geometry?.dispose();
    const materials = child.material
      ? Array.isArray(child.material)
        ? child.material
        : [child.material]
      : [];
    for (const mat of materials) {
      for (const value of Object.values(mat)) {
        if (value?.isTexture) value.dispose();
      }
      mat.dispose();
    }
  });
}

/**
 * Interactive 2.5D Three.js presentation for single-image products.
 * Keeps the uploaded product photograph crisp and undistorted while adding
 * layered backing depth, studio lighting, floor shadows, zoom, and bounded tilt orbit.
 */
export default function PhotoStage({ src, label, playing, quality, controlsRef, onFallback }) {
  const host = useRef(null);
  const autoPlay = useRef(playing);
  const fallbackRef = useRef(onFallback);
  const [busy, setBusy] = useState(true);
  const requestFrame = useRef(null);

  useEffect(() => {
    autoPlay.current = playing;
    requestFrame.current?.();
  }, [playing]);

  useEffect(() => {
    fallbackRef.current = onFallback;
  }, [onFallback]);

  useEffect(() => {
    const container = host.current;
    if (!container) return undefined;

    let renderer;
    let frame = 0;
    let dead = false, visible = true, lost = false, settleUntil = 0;
    let controls;
    const pointer = { x: 0, y: 0 };

    try {
      renderer = new WebGLRenderer({
        antialias: quality?.resolved !== 'low',
        alpha: true,
        powerPreference: quality?.resolved === 'ultra' ? 'high-performance' : 'low-power',
      });
    } catch {
      fallbackRef.current?.();
      return undefined;
    }

    const canvas = renderer.domElement;
    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality?.dprCap || 1.75));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = !!quality?.shadows;
    renderer.outputColorSpace = SRGBColorSpace;
    canvas.className = 'size-full touch-none';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', label || 'Interactive 2.5D product preview');
    container.replaceChildren(canvas);

    const onContextLost = (event) => {
      event.preventDefault();
      lost = true;
      cancelAnimationFrame(frame);
      fallbackRef.current?.();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);

    const scene = new Scene();
    const camera = new PerspectiveCamera(35, width / height, 0.1, 40);
    camera.position.set(0, 0.16, 4.1);

    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 2.1;
    controls.maxDistance = 6.2;
    controls.minAzimuthAngle = -Math.PI * 0.22;
    controls.maxAzimuthAngle = Math.PI * 0.22;
    controls.minPolarAngle = Math.PI * 0.36;
    controls.maxPolarAngle = Math.PI * 0.64;

    const ambient = new AmbientLight(0xffffff, 1.45);
    const key = new DirectionalLight(0xfff1d6, 1.35);
    key.position.set(2.4, 3.8, 3.6);
    key.castShadow = !!quality?.shadows;
    key.shadow.mapSize.setScalar(512);
    const fill = new DirectionalLight(0xb794f4, 0.45);
    fill.position.set(-2.8, 1.6, 2.2);
    scene.add(ambient, key, fill);

    const floor = new Mesh(new PlaneGeometry(10, 10), new ShadowMaterial({ opacity: 0.24 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.24;
    floor.receiveShadow = !!quality?.shadows;
    scene.add(floor);

    const halo = new Mesh(
      new RingGeometry(0.45, 1.05, 48),
      new MeshStandardMaterial({
        color: new Color('#d6a85c'),
        metalness: 0.42,
        roughness: 0.48,
        transparent: true,
        opacity: 0.16,
      }),
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = -1.23;
    scene.add(halo);

    const holder = new Group();
    scene.add(holder);

    const loader = new TextureLoader();
    loader.setCrossOrigin('anonymous');

    loader.load(
      src,
      (texture) => {
        if (dead) {
          texture.dispose();
          return;
        }
        texture.colorSpace = SRGBColorSpace;
        const img = texture.image;
        const aspect = img?.width && img?.height ? img.width / img.height : 1;
        const maxSide = 2.05;
        const planeW = aspect >= 1 ? maxSide : maxSide * aspect;
        const planeH = aspect >= 1 ? maxSide / aspect : maxSide;

        // Subtle golden-bronze studio tablet behind the photograph for layered 2.5D parallax
        const backing = new Mesh(
          new BoxGeometry(planeW + 0.14, planeH + 0.14, 0.06),
          new MeshStandardMaterial({
            color: new Color('#211b2d'),
            metalness: 0.28,
            roughness: 0.52,
          }),
        );
        backing.position.z = -0.055;
        backing.castShadow = !!quality?.shadows;

        const trim = new Mesh(
          new BoxGeometry(planeW + 0.165, planeH + 0.165, 0.02),
          new MeshStandardMaterial({
            color: new Color('#d6a85c'),
            metalness: 0.65,
            roughness: 0.34,
          }),
        );
        trim.position.z = -0.088;

        const photoMat = new MeshBasicMaterial({
          map: texture,
          toneMapped: false,
          transparent: true,
          alphaTest: 0.02,
        });
        const photoPlane = new Mesh(new PlaneGeometry(planeW, planeH), photoMat);
        photoPlane.position.z = 0.015;
        photoPlane.castShadow = !!quality?.shadows;

        holder.add(trim, backing, photoPlane);
        setBusy(false);
        wake();
      },
      undefined,
      () => {
        if (!dead) fallbackRef.current?.();
      },
    );

    const onPointerMove = (event) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      wake();
    };
    const onPointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
      wake();
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);

    controlsRef.current = {
      zoom(direction) {
        camera.position.z = Math.max(2.1, Math.min(6.2, camera.position.z - direction * 0.45));
        wake();
      },
      reset() {
        pointer.x = 0;
        pointer.y = 0;
        holder.rotation.set(0, 0, 0);
        camera.position.set(0, 0.16, 4.1);
        controls.target.set(0, 0, 0);
        controls.update();
        wake();
      },
    };

    const canRender = () => !dead && !lost && visible && !document.hidden;
    const startedAt = performance.now();
    const render = time => {
      frame = 0;
      if (!canRender()) return;
      const elapsed = (time - startedAt) * .001;
      if (quality?.resolved !== 'disabled') {
        holder.position.y = autoPlay.current ? Math.sin(elapsed * 1.45) * .032 : 0;
        const targetY = autoPlay.current
          ? Math.sin(elapsed * 0.9) * 0.24
          : pointer.x * 0.14;
        const targetX = pointer.y * -0.09;
        holder.rotation.y += (targetY - holder.rotation.y) * 0.08;
        holder.rotation.x += (targetX - holder.rotation.x) * 0.08;
      }
      controls.update();
      renderer.render(scene, camera);
      if (!frame && (autoPlay.current || time < settleUntil)) frame = requestAnimationFrame(render);
    };
    function wake() {
      if (!canRender()) return;
      settleUntil = performance.now() + 450;
      if (!frame) frame = requestAnimationFrame(render);
    }
    requestFrame.current = wake;

    const resize = () => {
      const w = container.clientWidth, h = container.clientHeight;
      if (!w || !h || lost) return;
      camera.aspect = w/h;
      camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);
      wake();
    };
    const observer = window.ResizeObserver && new ResizeObserver(resize);
    observer?.observe(container);
    if (!observer) window.addEventListener('resize',resize);
    const visibility = () => {
      if (canRender()) wake();
      else { cancelAnimationFrame(frame); frame = 0; }
    };
    const intersection = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    });
    intersection?.observe(container);
    controls.addEventListener('change',wake);
    document.addEventListener('visibilitychange',visibility);
    wake();

    return () => {
      dead = true;
      requestFrame.current = null;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      intersection?.disconnect();
      window.removeEventListener('resize',resize);
      document.removeEventListener('visibilitychange',visibility);
      controls.removeEventListener('change',wake);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      controlsRef.current = null;
      controls?.dispose();
      disposeObject(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [label, quality?.dprCap, quality?.resolved, quality?.shadows, controlsRef, src]);

  return (
    <div className="relative h-[min(48vh,420px)] overflow-hidden rounded-xl bg-[radial-gradient(circle_at_top,rgba(214,168,92,0.18),transparent_60%),var(--bg-card)]">
      <div ref={host} className="size-full" />
      {busy && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-card/65 backdrop-blur-xs">
          <div role="status" className="grid w-40 gap-2 text-center text-sm text-muted">Loading preview…<StoreShimmer className="h-1.5"/></div>
        </div>
      )}
    </div>
  );
}
