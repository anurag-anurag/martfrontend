import { useEffect, useRef, useState } from 'react';
import { Download, ImagePlus, Upload } from 'lucide-react';
import { useAdmin } from '../../hooks/retail.js';
import { parameters, send } from '../../services/api.js';
import { fetchStaffFile, isNativeAdmin } from '../../services/admin-native.js';
import { shareAdminBlob } from '../../services/admin-files.js';
import { exportCreativeCanvas } from '../../utils/creative-canvas.js';
import { enhanceImage } from '../../utils/creative-image.js';
import { AdminLoading } from './loading.jsx';

const root = '/admin/creative';
const accept = 'image/png,image/jpeg,image/webp';
const weight = bytes => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 }).format(bytes / 1024) + ' KB';
export async function saveCreativeFile(blob, name) {
  if (isNativeAdmin()) return shareAdminBlob(blob, name);
  const src = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = src;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(src), 3000);
}

export function useCreativeImage(path) {
  const secure = isNativeAdmin() && path?.startsWith('/api/v1/admin/creative/');
  const [image, setImage] = useState(null);
  useEffect(() => {
    if (!secure) return;
    const controller = new AbortController();
    let objectUrl;
    fetchStaffFile(path, { signal: controller.signal }).then(response => {
      if (!response.ok) throw new Error('Image unavailable');
      return response.blob();
    }).then(blob => {
      if (controller.signal.aborted) return;
      objectUrl = URL.createObjectURL(blob);
      setImage({ path, url: objectUrl });
    }).catch(() => {});
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, secure]);
  return secure ? (image?.path === path ? image.url : undefined) : path;
}

export function CreativePicture({ src, fallback, ...imageProps }) {
  const preview = useCreativeImage(src);
  if (isNativeAdmin()) return <img src={preview} {...imageProps}/>;
  return <picture><source srcSet={src} type="image/webp"/><img src={fallback} {...imageProps}/></picture>;
}
export function uploadCreative(file, name, source) {
  const body = new FormData();
  body.set('image', file);
  body.set('name', name);
  body.set('source', source);
  return send(root + '/assets', body);
}
export const creativeEvent = operation => send(root + '/events', { operation }).catch(() => {});

export function CreativeMedia({ onChoose, onUpload, selected }) {
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');
  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState('canva');
  const [file, setFile] = useState(null);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  const input = useRef(null);
  const path = root + '/assets?' + parameters({ q: search.trim(), source, page });
  const assets = useAdmin('creative-media', path);
  async function upload(event) {
    event.preventDefault();
    if (!file) return;
    setPending(true);
    try {
      const saved = await uploadCreative(file, name.trim() || file.name.slice(0, 120), origin);
      setStatus('Image saved to the library.');
      if (input.current) input.current.value = '';
      setName('');
      setFile(null);
      onUpload?.(saved);
      await assets.refetch();
    } catch (error) { setStatus(error.message); }
    finally { setPending(false); }
  }
  return <div className="min-w-0 space-y-4">
    <form className="grid gap-3 rounded-2xl border border-line bg-elevated p-4 sm:grid-cols-2" onSubmit={upload}>
      <label className="field">Image file
        <input ref={input} type="file" accept={accept} required onChange={event => setFile(event.target.files[0])}/>
      </label>
      <label className="field">Image name<input value={name} maxLength={120} onChange={event => setName(event.target.value)} placeholder="Use filename"/></label>
      <label className="field">Source<select value={origin} onChange={event => setOrigin(event.target.value)}>
        <option value="canva">Canva export</option><option value="upload">Store media</option>
      </select></label>
      <button className="primary self-end justify-self-start" disabled={pending || !file}><Upload size={16}/> Save image</button>
      {status && <p className="text-sm text-muted sm:col-span-2" role="status">{status}</p>}
    </form>
    <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
      <input type="search" aria-label="Search media" value={search} placeholder="Search images" onChange={event => { setSearch(event.target.value); setPage(1); }}/>
      <select aria-label="Filter by media source" value={source} onChange={event => { setSource(event.target.value); setPage(1); }}>
        <option value="">All sources</option><option value="canva">Canva</option><option value="upload">Store media</option>
        <option value="poster">Local posters</option><option value="enhancement">Enhanced images</option>
      </select>
    </div>
    {assets.isPending && <AdminLoading variant="media-cards" count={6} label="Loading media"/>}
    {assets.error && <p role="alert" className="form-error">{assets.error.message}</p>}
    {assets.data?.items.length === 0 && <p className="muted">No matching images.</p>}
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {assets.data?.items.map(asset => {
        const publishable = asset.uses.filter(item => ['hero', 'category', 'sia'].includes(item.placement));
        const active = publishable.some(item => Date.parse(item.startsAt) <= Date.now() && Date.now() < Date.parse(item.endsAt));
        return <li key={asset._id} className="min-w-0 rounded-2xl border border-line bg-card p-3">
          <CreativePicture src={asset.thumbnail} fallback={asset.fallback} alt="" width={asset.width} height={asset.height} loading="lazy" className="aspect-video w-full rounded-lg bg-soft object-contain"/>
          <strong className="mt-2 block break-words">{asset.name}</strong>
          <dl className="mt-1 grid gap-1 text-xs text-muted">
            <div><dt className="sr-only">Source and status</dt><dd>{asset.source} · {active ? 'Live' : publishable.some(item => Date.parse(item.startsAt) > Date.now()) ? 'Scheduled' : 'Private'}</dd></div>
            <div><dt className="sr-only">Size and date</dt><dd>{asset.width} × {asset.height} · {weight(asset.originalBytes)} · {new Date(asset.createdAt).toLocaleDateString('en-IN')}</dd></div>
            <div><dt className="sr-only">Usage</dt><dd>{asset.uses.map(item => item.title + ' (' + item.placement + ')').join(', ') || 'Unused'}</dd></div>
          </dl>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {onChoose && <button className="secondary min-h-9" type="button" aria-pressed={selected === asset._id} onClick={() => onChoose(asset)}><ImagePlus size={14}/> Use image</button>}
            <a className="text-button min-h-9 px-2" href={asset.url.replace(/\/display$/, '/original')} download>Original</a>
            {asset.uses.some(row => row.canvaUrl) && <a className="text-button min-h-9 px-2" href={asset.uses.find(row => row.canvaUrl).canvaUrl} target="_blank" rel="noreferrer">Canva</a>}
          </div>
        </li>;
      })}
    </ul>
    {(page > 1 || assets.data?.total > 24) && <div className="flex items-center gap-3">
      <button className="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
      <span className="muted">Page {page}</span>
      <button className="secondary" disabled={!assets.data || page * 24 >= assets.data.total} onClick={() => setPage(page + 1)}>Next</button>
    </div>}
  </div>;
}

const imageOptions = { crop: 'original', remove: false, transparent: true, background: '#FFF8E7', center: false,
  shadow: false, size: 1080, tolerance: 32, brightness: 100, contrast: 100 };

export function CreativeEnhancement({ onAsset, originalPhoto }) {
  const [source, setSource] = useState('');
  const [filename, setFilename] = useState('');
  const [options, setOptions] = useState(imageOptions);
  const [after, setAfter] = useState('');
  const [status, setStatus] = useState('');
  const [pending, setPending] = useState(false);
  const [encoding, setEncoding] = useState('image/webp');
  const change = (key, value) => setOptions(previous => ({ ...previous, [key]: value }));
  const original = source || originalPhoto;
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  useEffect(() => () => { if (after) URL.revokeObjectURL(after); }, [after]);
  useEffect(() => { setAfter(''); }, [original, options]);
  async function render(action) {
    setPending(true);
    setStatus('');
    try {
      const canvas = await enhanceImage(original, options);
      const blob = await exportCreativeCanvas(canvas, encoding);
      const ext = blob.type === 'image/webp' ? 'webp' : 'png';
      const name = (filename || 'Product image').replace(/\.[^.]+$/, '') + ' enhanced';
      setAfter(URL.createObjectURL(blob));
      if (action === 'download') {
        await saveCreativeFile(blob, name + '.' + ext);
        void creativeEvent('enhancement-export');
      }
      if (action === 'save') {
        const asset = await uploadCreative(new File([blob], name + '.' + ext, { type: blob.type }), name, 'enhancement');
        onAsset?.(asset);
        setStatus('Enhanced copy saved. The original is still available.');
      } else setStatus(weight(blob.size) + ' · ' + canvas.width + ' × ' + canvas.height);
    } catch (error) { setStatus(error.message); void creativeEvent('export-failed'); }
    finally { setPending(false); }
  }
  return <div className="grid min-w-0 gap-4">
    <div className="rounded-xl border border-line bg-elevated p-3 text-sm text-secondary-ink">
      Background removal is intended for solid backgrounds. Check the product edges, label and colour in the preview before saving.
    </div>
    <label className="field">Choose another original
      <input type="file" accept={accept} onChange={event => {
        const file = event.target.files[0];
        setSource(file ? URL.createObjectURL(file) : '');
        setFilename(file?.name || '');
      }}/>
    </label>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <label className="field">Crop<select value={options.crop} onChange={event => change('crop', event.target.value)}>
        <option value="original">Original ratio</option><option value="square">Square</option><option value="portrait">Portrait</option>
      </select></label>
      <label className="field">Maximum edge<select value={options.size} onChange={event => change('size', Number(event.target.value))}>
        {[512,800,1080,1440,1600].map(size => <option key={size}>{size}</option>)}
      </select></label>
      <label className="field">Export format<select value={encoding} onChange={event => setEncoding(event.target.value)}>
        <option value="image/webp">WebP</option><option value="image/png">PNG</option>
      </select></label>
      <label className="field">Brightness {options.brightness}%<input type="range" min="75" max="125" value={options.brightness} onChange={event => change('brightness', Number(event.target.value))}/></label>
      <label className="field">Contrast {options.contrast}%<input type="range" min="75" max="125" value={options.contrast} onChange={event => change('contrast', Number(event.target.value))}/></label>
      <label className="field">Background tolerance<input type="range" min="5" max="70" value={options.tolerance} disabled={!options.remove} onChange={event => change('tolerance', Number(event.target.value))}/></label>
      <label className="field">Background colour<input type="color" value={options.background} disabled={options.transparent} onChange={event => change('background', event.target.value)}/></label>
      {[['remove', 'Remove solid background'], ['transparent', 'Transparent background'], ['center', 'Centre with padding'], ['shadow', 'Soft shadow']].map(([key, label]) =>
        <label key={key} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={options[key]} onChange={event => change(key, event.target.checked)}/>{label}</label>)}
    </div>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      {[['Original', original], ['Enhanced preview', after]].map(([label, src]) => <figure key={label} className="min-w-0 rounded-xl border border-line bg-soft p-3">
        <figcaption className="mb-2 text-sm font-semibold">{label}</figcaption>
        {src ? <img src={src} alt={label} className="h-52 w-full object-contain"/> : <p className="muted py-6">Preview available after processing.</p>}
      </figure>)}
    </div>
    <div className="flex flex-wrap gap-2">
      <button className="primary" disabled={!original || pending} onClick={() => void render('preview')}>Preview enhancement</button>
      <button className="secondary" disabled={!after || pending} onClick={() => void render('download')}><Download size={16}/> Download copy</button>
      <button className="secondary" disabled={!after || pending} onClick={() => void render('save')}>Save enhanced copy</button>
    </div>
    {status && <p className="text-sm text-muted" role="status">{status}</p>}
  </div>;
}
