import { mkdir,writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { fileURLToPath,URL } from 'node:url';
import { BoxGeometry,CylinderGeometry,Group,LatheGeometry,Mesh,MeshStandardMaterial,OctahedronGeometry,TorusGeometry,Vector2 } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';

// GLTFExporter uses FileReader to write the binary Blob in browsers.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(value => {this.result=value;this.onloadend?.();});
  }
};
const dir = fileURLToPath(new URL('../public/media/models/',import.meta.url));
await mkdir(dir,{recursive:true});
const mesh = (geometry,color,x=0,y=0,z=0,metalness=.12) => {
  const item=new Mesh(geometry,new MeshStandardMaterial({color,roughness:.34,metalness}));
  item.position.set(x,y,z);
  return item;
};
const lathe = points => new LatheGeometry(points.map(([radius,y])=>new Vector2(radius,y)),32);
const box = (w,h,d) => new BoxGeometry(w,h,d);
const cylinder = (r1,r2,h) => new CylinderGeometry(r1,r2,h,32);
const variants = {
  bucket:()=>{
    const bucket = mesh(lathe([[0,-.52],[.40,-.52],[.55,.54],[.49,.54],[.35,-.43],[0,-.43]]),0x5770ee);
    const rim=mesh(new TorusGeometry(.52,.035,12,36),0xa8b5ff,0,.53);
    rim.rotation.x=Math.PI/2;
    const handle=mesh(new TorusGeometry(.54,.025,8,28,Math.PI),0xb7c6e8,0,.49);
    return [bucket,rim,handle];
  },
  bottle:()=>[
    mesh(lathe([[0,-.76],[.29,-.76],[.32,-.65],[.32,.37],[.24,.52],[.16,.59],[.16,.7],[0,.7]]),0x44a3d5),
    mesh(cylinder(.177,.177,.16),0x5044b5,0,.73),
    mesh(cylinder(.326,.326,.29),0xb9e9f5,0,-.07),
  ],
  container:()=>[
    mesh(box(1.3,.52,.84),0x697bea,0,-.07),
    mesh(box(1.37,.13,.91),0x9ce0ef,0,.24),
    mesh(box(.22,.18,.075),0xe3e9ff,0,.14,.46),
  ],
  ring:()=>{
    const band=mesh(new TorusGeometry(.48,.085,16,42),0xdca65a,0,0,0,.82);
    const stone=mesh(new OctahedronGeometry(.22),0xbeb1ff,0,.58,0,.35);
    stone.rotation.y=.42;
    return [band,stone,mesh(box(.27,.08,.20),0xe4ba75,0,.48,0,.74)];
  },
  grocery:()=>[
    mesh(box(.74,1.06,.32),0xd6ad77),
    mesh(box(.75,.58,.326),0x5755be,0,.03),
    mesh(box(.76,.075,.33),0xebd49e,0,.53),
    mesh(new OctahedronGeometry(.14),0xe4c892,0,.03,.175),
  ],
};
const exporter=new GLTFExporter();
for (const [name,items] of Object.entries(variants)) {
  const group=new Group();
  group.name='SmartMart original illustrative '+name;
  group.add(...items());
  const binary=await exporter.parseAsync(group,{binary:true});
  await writeFile(dir+name+'.glb',Buffer.from(binary));
  group.traverse(object=>{object.geometry?.dispose();object.material?.dispose();});
}
