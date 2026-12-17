import { useEffect } from 'react';
import gsap from 'gsap';
import { AmbientLight, BoxGeometry, DirectionalLight, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, TorusGeometry, WebGLRenderer } from 'three';

export default function StaffEmblemScene({ dpr, renderHost }) {
  useEffect(() => {
    const host = renderHost.current;
    if (!host) return undefined;
    let renderer;
    try {
      renderer = new WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'low-power' });
    } catch {
      return undefined;
    }
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-hidden', 'true');
    renderer.setPixelRatio(Math.min(dpr || 1, 1.3));
    host.append(canvas);

    const scene = new Scene();
    const camera = new PerspectiveCamera(34, 1, .1, 15);
    camera.position.set(2.15, 2, 3.25);
    camera.lookAt(0, .12, 0);
    const light = new DirectionalLight(0xffe6bf, 2.1);
    light.position.set(-2.8, 4.1, 2.2);
    scene.add(new AmbientLight(0xffe7f6, 1.55), light);

    const emblem = new Group();
    emblem.rotation.y = -.38;
    scene.add(emblem);
    const plates = new BoxGeometry(1.2, .145, .83);
    for (const [index, color] of [0x452857, 0x915990, 0xedb572].entries()) {
      const plate = new Mesh(plates, new MeshStandardMaterial({ color, roughness: .35, metalness: .31 }));
      plate.position.y = index * .225 - .2;
      plate.rotation.y = index * .19;
      emblem.add(plate);
    }
    const ring = new Mesh(new TorusGeometry(.8, .017, 7, 42), new MeshStandardMaterial({ color:0xe8b67d, roughness:.45, metalness:.35 }));
    ring.rotation.set(1, .1, 0);
    ring.position.y = -.24;
    emblem.add(ring);

    let stopped = false;
    const draw = () => {
      if (!stopped && !document.hidden) renderer.render(scene, camera);
    };
    const resize = () => {
      const { clientWidth:width, clientHeight:height } = host;
      if (!width || !height || stopped) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      draw();
      host.setAttribute('data-rendered', '');
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    const animation = gsap.from(emblem.rotation, { x: .34, y: -.86, duration: .8, ease: 'power2.out', onUpdate: draw });
    const onLoss = event => {
      event.preventDefault();
      stopped = true;
      animation.kill();
      host.removeAttribute('data-rendered');
    };
    canvas.addEventListener('webglcontextlost', onLoss);
    document.addEventListener('visibilitychange', draw);
    resize();

    return () => {
      stopped = true;
      animation.kill();
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', onLoss);
      document.removeEventListener('visibilitychange', draw);
      plates.dispose();
      ring.geometry.dispose();
      for (const item of emblem.children) item.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      host.removeAttribute('data-rendered');
    };
  }, [dpr, renderHost]);
  return null;
}
