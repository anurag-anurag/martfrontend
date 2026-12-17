import { useEffect, useRef } from 'react';
import {
  AmbientLight, Box3, BoxGeometry, BufferGeometry, CylinderGeometry, DirectionalLight, Float32BufferAttribute,
  Group, LoadingManager, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Points,
  PointsMaterial, Scene, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';

function disposeScene(root) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  root.traverse(node => {
    if (node.geometry) geometries.add(node.geometry);
    for (const material of [node.material].flat().filter(Boolean)) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  textures.forEach(texture => texture.dispose());
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
}

function sunrise() {
  const group = new Group();
  const gold = new MeshStandardMaterial({ color: 0xe9a847, metalness: .42, roughness: .27 });
  const sun = new Mesh(new SphereGeometry(.56, 32, 18, 0, Math.PI * 2, 0, Math.PI / 2), gold);
  group.add(sun);
  for (let i = 0; i < 7; i++) {
    const angle = .15 + (Math.PI - .3) * i / 6;
    const ray = new Mesh(new BoxGeometry(.21, .055, .05), gold);
    ray.position.set(Math.cos(angle) * .83, Math.sin(angle) * .83, 0);
    ray.rotation.z = angle;
    group.add(ray);
  }
  for (let i = 0; i < 3; i++) {
    const line = new Mesh(new BoxGeometry(1.25 - i * .24, .055, .06), gold);
    line.position.y = -.12 - i * .13;
    group.add(line);
  }
  group.position.y = 1.02;
  return group;
}

function photoMesh(texture) {
  const { width, height } = texture.image;
  const ratio = width / Math.max(1, height);
  const w = Math.min(1.12, 1.64 * ratio), h = w / ratio;
  texture.colorSpace = SRGBColorSpace;
  const group = new Group();
  const backing = new Mesh(new BoxGeometry(w + .04,h + .04,.065), new MeshStandardMaterial({ color: 0xc9a16f, metalness: .24, roughness: .46 }));
  const photo = new Mesh(new PlaneGeometry(w,h), new MeshBasicMaterial({ map: texture, transparent: true, alphaTest: .015, toneMapped: false }));
  photo.position.z = .037;
  group.add(backing, photo);
  group.position.y = h / 2 + .18;
  return group;
}

async function loadDisplay(asset) {
  if (asset.model) {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const manager = new LoadingManager();
      manager.setURLModifier(value => {
        if (/^(?:blob:|data:)/.test(value)) return value;
        const url = new URL(value,location.href);
        if (url.origin !== location.origin || !/^\/(uploads|media\/models)\//.test(url.pathname)) {
          throw new Error('Unsupported model resource');
        }
        return url.href;
      });
      const { scene } = await new GLTFLoader(manager).loadAsync(asset.model);
      const bounds = new Box3().setFromObject(scene);
      const size = bounds.getSize(new Vector3());
      const max = Math.max(size.x,size.y,size.z);
      if (max > 0 && Number.isFinite(max)) {
        const centre = bounds.getCenter(new Vector3());
        const group = new Group();
        group.add(scene);
        scene.position.sub(centre);
        group.scale.setScalar(1.37 / max);
        group.position.y = size.y * .5 * group.scale.y + .16;
        return group;
      }
      disposeScene(scene);
    } catch { /* An authored photo can still represent a product whose model does not load. */ }
  }
  if (!asset.photo) return null;
  try {
    return photoMesh(await new TextureLoader().loadAsync(asset.photo));
  } catch {
    return null;
  }
}

export default function HeroShowcase({ quality, assetKey, paused, onReady, onFallback }) {
  const host = useRef(null), wake = useRef(null), playing = useRef(!paused);
  const handlers = useRef({ onReady, onFallback });
  const { dpr, resolved, particles } = quality;
  useEffect(() => { handlers.current = { onReady, onFallback }; }, [onReady,onFallback]);
  useEffect(() => { playing.current = !paused; wake.current?.(); }, [paused]);

  useEffect(() => {
    const container = host.current;
    if (!container) return undefined;
    const high = resolved === 'ultra' || resolved === 'high';
    const ultra = resolved === 'ultra';
    let renderer;
    try {
      renderer = new WebGLRenderer({ alpha:true, antialias:high, powerPreference:ultra?'high-performance':'low-power' });
    } catch {
      handlers.current.onFallback();
      return undefined;
    }
    const canvas = renderer.domElement;
    canvas.className = 'size-full block';
    canvas.setAttribute('aria-hidden','true');
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.setPixelRatio(dpr);
    renderer.shadowMap.enabled = high;
    container.replaceChildren(canvas);

    const scene = new Scene(), stage = new Group(), camera = new PerspectiveCamera(35,1,.1,24);
    scene.add(stage);
    const key = new DirectionalLight(0xffedce,2.2);
    key.position.set(-3,4,4);
    key.castShadow = high;
    key.shadow.mapSize.setScalar(ultra ? 1024 : 512);
    const fill = new DirectionalLight(0xffbb76,1.1);
    fill.position.set(2,2,-3);
    scene.add(new AmbientLight(0xfff3df,1.45),key,fill);

    const gold = new MeshStandardMaterial({ color: 0xd39c60, metalness: .34, roughness: .46 });
    const deck = new Mesh(new CylinderGeometry(1.62,1.73,.15,48),gold);
    deck.position.y = -.08;
    deck.receiveShadow = high;
    const ring = new Mesh(new TorusGeometry(1.49,.018,8,64),gold);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = .018;
    const emblem = sunrise();
    stage.add(deck,ring,emblem);

    const sparks = Array.from({length:particles}, (_, i) => {
      const angle = i * 2.39996;
      const radius = 1.2 + (i % 13) * .075;
      return [Math.cos(angle) * radius, .23 + (i % 19) * .105, Math.sin(angle) * radius];
    }).flat();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(sparks,3));
    const dust = new Points(geometry,new PointsMaterial({ color:0xffc57b, size:.029, transparent:true, opacity:.62, depthWrite:false }));
    scene.add(dust);

    let isVisible = true, destroyed = false, lost = false, first = true, frame = 0;
    let elapsed = 0, previous = 0, slow = 0, lowerDpr = false, scroll = 0;
    const interval = 1000 / (ultra ? 55 : high ? 42 : 29);
    const pointer = { x: 0, y: 0 };
    const products = [];
    const eligible = () => !destroyed && !lost && !document.hidden && isVisible;
    const draw = () => {
      if (!eligible()) return;
      renderer.render(scene,camera);
      if (first) { first = false; handlers.current.onReady(); }
    };
    const resize = () => {
      const width = container.clientWidth, height = container.clientHeight;
      if (!width || !height || destroyed || lost) return;
      camera.aspect = width / height;
      camera.position.set(.05,1.75,Math.max(4.45,5.03 / camera.aspect));
      camera.lookAt(0,.80,0);
      camera.updateProjectionMatrix();
      renderer.setSize(width,height,false);
      draw();
    };
    const tick = time => {
      frame = 0;
      if (!eligible() || !playing.current) return;
      const delta = previous ? time - previous : interval;
      if (delta >= interval) {
        previous = time;
        elapsed += Math.min(62,delta)/1000;
        if (high && dpr > 1 && !lowerDpr) {
          slow = delta > 58 ? slow + 1 : Math.max(0,slow - 1);
          if (slow > 18) { lowerDpr = true; renderer.setPixelRatio(1); resize(); }
        }
        for (const item of products) {
          item.mesh.position.y = item.height + .045 * Math.sin(elapsed * 1.42 + item.phase);
          item.mesh.rotation.y = item.angle + .1 * Math.sin(elapsed * .8 + item.phase);
        }
        emblem.rotation.y = .09 * Math.sin(elapsed * .66);
        dust.rotation.y = elapsed * .095;
        camera.position.y += (1.75 + scroll * .38 - camera.position.y) * .09;
        camera.lookAt(0,.80 + scroll * .13,0);
        stage.rotation.y += (-.1 + pointer.x * .27 - stage.rotation.y) * .1;
        stage.rotation.x += (pointer.y * .06 - stage.rotation.x) * .1;
        draw();
      }
      frame = requestAnimationFrame(tick);
    };
    const update = () => {
      if (!eligible() || !playing.current) {
        cancelAnimationFrame(frame);
        frame = 0;
        previous = 0;
      } else if (!frame) frame = requestAnimationFrame(tick);
    };
    wake.current = update;

    const assets = JSON.parse(assetKey);
    assets.forEach((asset,index) => {
      void loadDisplay(asset).then(mesh => {
        if (!mesh) return;
        if (destroyed || lost) { disposeScene(mesh); return; }
        const centre = index - (assets.length - 1) / 2;
        mesh.position.x = centre * 1.05;
        mesh.position.z = Math.abs(centre) * -.22;
        mesh.rotation.y = centre * -.19;
        if (high) mesh.traverse(node => { if (node.isMesh) node.castShadow = true; });
        products.push({ mesh, height:mesh.position.y, angle:mesh.rotation.y, phase:index * .93 });
        emblem.visible = false;
        stage.add(mesh);
        draw();
      });
    });

    const visual = container.closest('.showroom-hero-visual');
    const depth = event => { scroll = event.detail; };
    visual?.addEventListener('surya-scene-scroll',depth);
    const hero = container.closest('.showroom-hero');
    const move = event => {
      if (event.pointerType === 'touch' && !event.buttons) return;
      if (event.target.closest?.('button,a')) return;
      const bounds = container.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      pointer.x = Math.max(-1,Math.min(1,(event.clientX - bounds.left) / bounds.width * 2 - 1));
      pointer.y = Math.max(-1,Math.min(1,(event.clientY - bounds.top) / bounds.height * 2 - 1));
    };
    const reset = () => { pointer.x = 0; pointer.y = 0; };
    const fail = event => { event.preventDefault(); lost = true; update(); handlers.current.onFallback(); };
    const watcher = window.ResizeObserver && new ResizeObserver(resize);
    const intersection = window.IntersectionObserver && new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) draw();
      update();
    });
    watcher?.observe(container);
    if (!watcher) window.addEventListener('resize',resize);
    intersection?.observe(container);
    canvas.addEventListener('webglcontextlost',fail);
    hero?.addEventListener('pointermove',move,{passive:true});
    hero?.addEventListener('pointerleave',reset);
    hero?.addEventListener('pointercancel',reset);
    document.addEventListener('visibilitychange',update);
    resize();
    update();
    return () => {
      destroyed = true;
      wake.current = null;
      cancelAnimationFrame(frame);
      watcher?.disconnect();
      intersection?.disconnect();
      window.removeEventListener('resize',resize);
      visual?.removeEventListener('surya-scene-scroll',depth);
      hero?.removeEventListener('pointermove',move);
      hero?.removeEventListener('pointerleave',reset);
      hero?.removeEventListener('pointercancel',reset);
      canvas.removeEventListener('webglcontextlost',fail);
      document.removeEventListener('visibilitychange',update);
      disposeScene(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [assetKey,dpr,resolved,particles]);
  return <div ref={host} className="showroom-scene pointer-events-none"/>;
}
