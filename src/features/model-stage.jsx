import { useEffect,useRef,useState } from 'react';
import { AmbientLight,Box3,DirectionalLight,LoadingManager,Mesh,PerspectiveCamera,PlaneGeometry,Scene,ShadowMaterial,Vector3,WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { StoreShimmer } from '../components/customer/storefront-visuals.jsx';
import { measurementActive, monitorDuration } from '../services/measurement.js';
import { getBackendOrigin, resolveBackendUrl } from '../services/runtime.js';

function release(object) {
  object.traverse(child => {
    child.geometry?.dispose();
    const materials = child.material ? (Array.isArray(child.material) ? child.material : [child.material]) : [];
    for (const material of materials) {
      for (const property of Object.values(material)) if (property?.isTexture) property.dispose();
      material.dispose();
    }
  });
}

export default function ModelStage({src,label,playing,controlsRef,onFallback}) {
  const host = useRef(null), enabled = useRef(playing), fallback = useRef(onFallback);
  const [progress,setProgress] = useState(null);
  const [ready,setReady] = useState(false);
  fallback.current = onFallback;
  useEffect(() => {
    enabled.current = playing;
    controlsRef.current?.play();
  },[playing,controlsRef]);
  useEffect(() => {
    const node = host.current;
    const measured = measurementActive();
    const started = measured ? performance.now() : 0;
    let sampledFrames = 0, samplingFrom;
    let renderer;
    try {
      renderer = new WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
    } catch {
      fallback.current();
      return;
    }
    let disposed = false, active = false, frame;
    const appActive = { value: true };
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.5));
    renderer.shadowMap.enabled = true;
    renderer.domElement.setAttribute('aria-hidden','true');
    node.append(renderer.domElement);
    const scene = new Scene(), camera = new PerspectiveCamera(35,1,.02,30);
    const orbit = new OrbitControls(camera,renderer.domElement);
    orbit.enablePan = false;
    orbit.autoRotateSpeed = 2;
    const draw = () => {
      if (!disposed) renderer.render(scene,camera);
    };
    const move = () => {
      if (disposed || !active || !enabled.current || document.hidden || !appActive.value) {frame=undefined;return;}
      if (measured && sampledFrames < 45) {
        samplingFrom ??= performance.now();
        if (++sampledFrames === 45) monitorDuration('fps', 44_000 / Math.max(1, performance.now() - samplingFrom));
      }
      orbit.update();
      frame = requestAnimationFrame(move);
    };
    const play = () => {
      orbit.autoRotate = enabled.current;
      if (active && enabled.current && frame===undefined && !document.hidden && appActive.value) frame=requestAnimationFrame(move);
    };
    const resize = new ResizeObserver(() => {
      const {width,height} = node.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width/height;
      camera.updateProjectionMatrix();
      renderer.setSize(width,height,false);
      draw();
    });
    resize.observe(node);
    orbit.addEventListener('change',draw);
    const onAppState = event => {
      appActive.value = event.detail?.active !== false;
      if (appActive.value) play();
      else if (frame !== undefined) { cancelAnimationFrame(frame); frame = undefined; }
    };
    document.addEventListener('visibilitychange',play);
    window.addEventListener('smartmart-app-state',onAppState);
    const lost = event => {event.preventDefault();if(!disposed) fallback.current();};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    const manager = new LoadingManager();
    manager.setURLModifier(value => {
      if (/^(blob:|data:)/.test(value)) return value;
      const url = new URL(value,window.location.href);
      const allowedOrigin = url.origin === window.location.origin || (getBackendOrigin() && url.origin === getBackendOrigin());
      if (allowedOrigin && (/^\/(uploads|media\/models)\//.test(url.pathname)||/^\/api\/v1\/admin\/3d-jobs\/[a-f0-9]{24}\/preview$/.test(url.pathname))) return url.href;
      throw new Error('The model refers to an unsupported external resource.');
    });
    const light = new DirectionalLight(0xfff0db,3);
    light.position.set(2,4,3);
    light.castShadow = true;
    light.shadow.mapSize.set(512,512);
    light.shadow.bias = -.0006;
    const rim = new DirectionalLight(0xe8b9dd,2);
    rim.position.set(-3,2,-2);
    scene.add(light,rim,new AmbientLight(0xf6e0ee,1.55));
    new GLTFLoader(manager).load(resolveBackendUrl(src),asset => {
      if(disposed) {release(asset.scene);return;}
      const model = asset.scene;
      const bounds = new Box3().setFromObject(model);
      const largest = Math.max(...bounds.getSize(new Vector3()).toArray());
      if (!Number.isFinite(largest) || largest <= 0) {release(model);fallback.current();return;}
      const center = bounds.getCenter(new Vector3());
      const scale = 1.7/largest;
      model.position.sub(center.multiplyScalar(scale));
      model.scale.multiplyScalar(scale);
      model.traverse(child => {if(child.isMesh){child.castShadow=true;child.receiveShadow=true;}});
      const floor = new Mesh(new PlaneGeometry(9,9),new ShadowMaterial({opacity:.22}));
      floor.rotation.x=-Math.PI/2;
      floor.position.y= -bounds.getSize(new Vector3()).y*scale/2-.005;
      floor.receiveShadow=true;
      scene.add(model,floor);
      camera.position.set(2.45,1.6,3.3);
      orbit.minDistance = 1.7;
      orbit.maxDistance = 7;
      orbit.target.set(0,0,0);
      orbit.update();
      orbit.saveState();
      active = true;
      setReady(true);
      controlsRef.current = {
        reset:() => {orbit.reset();draw();},
        zoom:direction => {
          const offset = camera.position.clone().sub(orbit.target);
          offset.setLength(Math.min(orbit.maxDistance,Math.max(orbit.minDistance,offset.length()*(direction>0?.84:1.19))));
          camera.position.copy(orbit.target.clone().add(offset));
          orbit.update();draw();
        },
        play,
      };
      draw();
      if (measured) {
        monitorDuration('three', performance.now() - started);
        monitorDuration('draw-calls', renderer.info.render.calls);
        monitorDuration('triangles', renderer.info.render.triangles);
        monitorDuration('geometries', renderer.info.memory.geometries);
        monitorDuration('textures', renderer.info.memory.textures);
      }
      play();
    },event => {if (!disposed && event.total) setProgress(event.loaded / event.total);},() => {if (!disposed) fallback.current();});
    return () => {
      disposed = true;
      if(frame!==undefined)cancelAnimationFrame(frame);
      controlsRef.current = null;
      resize.disconnect();
      document.removeEventListener('visibilitychange',play);
      window.removeEventListener('smartmart-app-state',onAppState);
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      orbit.dispose();
      release(scene);
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  },[src,controlsRef]);
  return <div className="relative overflow-hidden rounded-xl bg-card">
    <div role="img" aria-label={label} ref={host} className="h-[min(48vh,420px)] touch-none [&>canvas]:size-full"/>
    {!ready && (
      <div className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-2 bg-card/75 backdrop-blur-xs">
        <div role="status" className="grid w-40 gap-2 text-center text-sm text-muted">
          <span>Loading 3D model…</span>
          {progress === null ? <StoreShimmer className="h-1.5"/> :
            <progress aria-label="Model download progress" className="h-2 w-full accent-accent" max={1} value={Math.min(progress,1)}/>}
        </div>
      </div>
    )}
  </div>;
}
