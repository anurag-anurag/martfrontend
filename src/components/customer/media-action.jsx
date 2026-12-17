import { Box,Image,LoaderCircle } from 'lucide-react';
import { phrase } from '../../utils/kiosk.js';

export const mediaKind=product=>product.modelPath?'model':product.spinImages?.length>1?'spin':product.images?.some(image=>!image.endsWith('.svg'))?'photo':null;

export function MediaAction({product,locale,onView,compact=false,availableOnly=false,iconOnly=false}) {
  const kind=mediaKind(product);
  const t=(a,b)=>phrase(locale,a,b);
  const pending=product.modelProcessing&&kind!=='model';
  const label=kind==='model'?t('3D View','3D दृश्य'):kind==='spin'?t('360° Photos','360° फ़ोटो'):kind==='photo'?t('3D Preview','3D पूर्वावलोकन'):t('3D Not Available','3D उपलब्ध नहीं');
  const status=kind==='model'?t('3D Available','3D उपलब्ध'):pending?t('3D Processing','3D तैयार हो रहा है'):kind?t('Interactive Photo','इंटरैक्टिव फ़ोटो'):t('3D Not Available','3D उपलब्ध नहीं');
  const Icon=pending?LoaderCircle:kind==='photo'?Image:Box;
  const title=kind&&pending?status+' · '+label:status;
  if(iconOnly) return kind
    ? <button type="button" className="detail-icon-button" onClick={()=>onView(product)} title={label} aria-label={label}><Icon size={17}/></button>
    : null;
  if(availableOnly) return kind ? <button type="button" className="secondary" onClick={()=>onView(product)}><Icon size={17}/>{label}</button> : null;
  return compact
    ? <button type="button" className="card-action card-3d" onClick={()=>onView(product)} disabled={!kind} title={title}
        aria-label={kind?label:status} data-state={pending?'processing':kind||'unavailable'}><Icon size={16}/><span>3D</span></button>
    : <div className="flex flex-wrap items-center gap-2">
        {kind&&<button type="button" className="secondary min-h-10 px-2.5" onClick={()=>onView(product)}><Icon size={16}/>{label}</button>}
        <small className="text-xs text-muted">{status}{kind&&kind!=='model'?' · '+t('No 3D model','3D मॉडल नहीं'):''}</small>
      </div>;
}

