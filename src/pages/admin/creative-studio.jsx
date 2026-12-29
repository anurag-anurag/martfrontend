import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Copy, Download, ImagePlus, Paintbrush, Save, Share2 } from 'lucide-react';
import { useAdmin } from '../../hooks/retail.js';
import { parameters, send } from '../../services/api.js';
import { CreativeEnhancement, CreativeMedia, CreativePicture, creativeEvent, saveCreativeFile, uploadCreative, useCreativeImage } from '../../components/admin/creative-media.jsx';
import { AdminLoading } from '../../components/admin/loading.jsx';
import { fetchStaffFile, isNativeAdmin } from '../../services/admin-native.js';
import { creativeFormats, creativeTemplates, defaultCreativeDesign } from '../../utils/creative-templates.js';
import { heroArt } from '../../constants/creative-art.js';
import { drawCreative, exportCreativeCanvas, loadCreativeImage, posterDetails } from '../../utils/creative-canvas.js';

const root = '/admin/creative';
const panels = [['poster', 'Design editor'], ['saved', 'Saved designs'], ['media', 'Media library'], ['enhance', 'Image enhancement']];
const placementLabels = { hero: 'Storefront hero', category: 'Category artwork', sia: 'SIA avatar' };
const artworkFormats = new Set(['category-art', 'sia-avatar']);
const assetPreview = (id, variant = 'display') => '/api/v1' + root + '/assets/' + id + '/' + variant;
const asDateInput = date => {
  const time = new Date(date);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};
const newDesign = () => ({ ...defaultCreativeDesign, config: { ...defaultCreativeDesign.config } });

function useArtwork(src) {
  const [state, setState] = useState({});
  useEffect(() => {
    if (!src) return;
    let active = true;
    loadCreativeImage(src).then(image => {
      if (active) setState({ src, image });
    }).catch(() => {
      if (active) setState({ src, failed: true });
    });
    return () => { active = false; };
  }, [src]);
  return src && state.src === src ? state : {};
}

function DesignControls({ design, change, setConfig, chooseTemplate, product, categories, disabled }) {
  const config = design.config;
  return <fieldset disabled={disabled} className="grid min-w-0 gap-3 sm:grid-cols-2">
    <label className="field">Design name<input value={design.title} maxLength={100} required onChange={event => change('title', event.target.value)}/></label>
    <label className="field">Template<select value={design.template} onChange={event => chooseTemplate(event.target.value)}>
      {Object.keys(creativeTemplates).map(name => <option key={name}>{name}</option>)}
    </select></label>
    <label className="field">Output size<select value={design.format} onChange={event => change('format', event.target.value)}>
      {Object.entries(creativeFormats).map(([key, [label, width, height]]) => <option key={key} value={key}>{label} · {width} × {height}</option>)}
    </select></label>
    <label className="field">Category<select value={design.category || ''} onChange={event => change('category', event.target.value)}>
      <option value="">No category assigned</option>
      {categories.map(row => <option key={row._id} value={row._id}>{row.name}</option>)}
    </select></label>
    <label className="field sm:col-span-2">Headline<input value={config.headline} maxLength={100} onChange={event => setConfig('headline', event.target.value)}/></label>
    <label className="field sm:col-span-2">Promotional message<input value={config.message} maxLength={150} onChange={event => setConfig('message', event.target.value)}/></label>
    {!!product?.variants?.length && <label className="field sm:col-span-2">Variant or shade
      <select value={config.variant} onChange={event => setConfig('variant', event.target.value)}>
        <option value="">Standard</option>
        {product.variants.map(variant => <option key={variant.key} value={variant.key}>{variant.name}</option>)}
      </select>
    </label>}
    <details className="rounded-xl border border-line bg-soft p-3 sm:col-span-2">
      <summary className="cursor-pointer font-semibold">Colours and layout</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {[['background', 'Background'], ['foreground', 'Text'], ['accent', 'Accent']].map(([key, label]) =>
          <label key={key} className="field">{label}<input type="color" value={config[key]} onChange={event => setConfig(key, event.target.value)}/></label>)}
        <label className="field">Image position<select value={config.imagePosition} onChange={event => setConfig('imagePosition', event.target.value)}>
          <option value="right">Right on a wide banner</option><option value="left">Left on a wide banner</option><option value="top">Above the copy</option>
        </select></label>
        <label className="field">Image size<input type="range" min=".65" max="1.15" step=".05" value={config.imageScale} onChange={event => setConfig('imageScale', Number(event.target.value))}/></label>
        <label className="field">Type size<input type="range" min=".75" max="1.2" step=".05" value={config.fontScale} onChange={event => setConfig('fontScale', Number(event.target.value))}/></label>
        <label className="field">Price position<select value={config.pricePosition} onChange={event => setConfig('pricePosition', event.target.value)}>
          <option value="inline">Below product name</option><option value="bottom">Near the bottom</option>
        </select></label>
        {[['gradient', 'Gradient'], ['offerBadge', 'Savings badge'], ['branding', 'Store logo and name'], ['decoration', 'Decorative shapes']].map(([key, label]) =>
          <label key={key} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={config[key]} onChange={event => setConfig(key, event.target.checked)}/>{label}</label>)}
      </div>
    </details>
    <label className="field sm:col-span-2">Canva editor link
      <input type="url" value={design.canvaUrl || ''} maxLength={350} placeholder="https://www.canva.com/design/…" onChange={event => change('canvaUrl', event.target.value)}/>
    </label>
  </fieldset>;
}

function CampaignControls({ design, onDone, execute }) {
  const [placement, setPlacement] = useState('hero');
  const [start, setStart] = useState(() => asDateInput(Date.now()));
  const [end, setEnd] = useState(() => asDateInput(Date.now() + 7 * 86400000));
  const [consent, setConsent] = useState(false);
  if (design.placement && design.placement !== 'draft') {
    return <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm">{placementLabels[design.placement]} · {new Date(design.startsAt).toLocaleString()} to {new Date(design.endsAt).toLocaleString()}</p>
      <button className="secondary" onClick={() => execute(async () => {
        onDone(await send(root + '/designs/' + design._id + '/unpublish'));
        return 'Design unpublished.';
      })}>Unpublish</button>
    </div>;
  }
  return <form className="grid gap-3 sm:grid-cols-2" onSubmit={event => {
    event.preventDefault();
    if (!consent) return;
    void execute(async () => {
      onDone(await send(root + '/designs/' + design._id + '/approve', {
        placement, startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString(),
      }));
      return 'Campaign approved.';
    });
  }}>
    <label className="field sm:col-span-2">Placement<select value={placement} onChange={event => { setPlacement(event.target.value); setConsent(false); }}>
      {Object.entries(placementLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label className="field">Starts<input type="datetime-local" required value={start} onChange={event => setStart(event.target.value)}/></label>
    <label className="field">Ends<input type="datetime-local" required value={end} onChange={event => setEnd(event.target.value)}/></label>
    <label className="flex items-start gap-2 text-sm text-secondary-ink sm:col-span-2">
      <input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)}/>
      I approve this artwork for the selected storefront placement and dates. Overlapping campaigns use the most recent start date.
    </label>
    <button className="primary justify-self-start" disabled={!consent || !design.image || !end || (placement === 'category' && !design.category)}>Approve campaign</button>
  </form>;
}

export default function CreativeStudio({ store }) {
  const client = useQueryClient();
  const [panel, setPanel] = useState('poster');
  const [design, setDesign] = useState(newDesign);
  const [dirty, setDirty] = useState(true);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [settledSearch, setSettledSearch] = useState('');
  const [assetTarget, setAssetTarget] = useState('image');
  const [localArtwork, setLocalArtwork] = useState(heroArt[0]);
  const [encoding, setEncoding] = useState('image/png');
  const canvas = useRef(null);
  const categories = useAdmin('creative-categories', '/admin/categories');
  const saved = useAdmin('creative-designs', root + '/designs');
  const found = useAdmin('creative-products', '/admin/products?' + parameters({ q: settledSearch, status: 'active', limit: 12 }), settledSearch.length >= 2);
  const product = useAdmin('creative-product', '/admin/products/item/' + design.product, Boolean(design.product));
  const details = posterDetails(product.data, design.config.variant, store);
  const sourcePhoto = useCreativeImage(design.photo ? assetPreview(design.photo) : details?.photo);
  const imageOnly = artworkFormats.has(design.format);
  const savedArtwork = useCreativeImage(design.image && !design.product && !design.photo ? assetPreview(design.image) : undefined);
  const asset = useArtwork(savedArtwork || sourcePhoto);
  const logo = useArtwork(store.logo || document.documentElement.dataset.defaultStoreLogo);
  const locked = design.placement && design.placement !== 'draft';
  useEffect(() => {
    const handle = setTimeout(() => setSettledSearch(search.trim()), 260);
    return () => clearTimeout(handle);
  }, [search]);
  useEffect(() => {
    if (!canvas.current || panel !== 'poster') return;
    drawCreative(canvas.current, { design, store, details, logo: logo.image, photo: asset.image, preview: true, imageOnly });
  }, [panel, design, store, details, logo.image, asset.image, imageOnly]);

  function change(key, value) {
    setDirty(true);
    setDesign(previous => ({ ...previous, [key]: value }));
  }
  function setConfig(key, value) {
    setDirty(true);
    setDesign(previous => ({ ...previous, config: { ...previous.config, [key]: value } }));
  }
  function loadDesign(row) {
    setDesign(row);
    setDirty(!row._id);
    setPanel('poster');
    setSearch('');
  }
  async function execute(operation) {
    if (pending) return;
    setError(false);
    setStatus('');
    setPending(true);
    try {
      const message = await operation();
      setStatus(message);
    } catch (failure) {
      setError(true);
      setStatus(failure.message);
    } finally { setPending(false); }
  }
  function persist(row = design) {
    const input = { title: row.title, template: row.template, format: row.format, config: row.config };
    for (const field of ['product', 'category', 'image', 'mobileImage', 'photo', 'canvaUrl']) if (row[field]) input[field] = row[field];
    return row._id ? send(root + '/designs/' + row._id, input, 'PUT') : send(root + '/designs', input);
  }
  function refresh() {
    void saved.refetch();
    void client.invalidateQueries({ queryKey: ['creative-storefront'] });
    void client.invalidateQueries({ queryKey: ['admin', 'creative-media'] });
  }
  const commit = row => { loadDesign(row); refresh(); };
  async function exportPoster(action) {
    const raw = action !== 'save' && Boolean(design.image) && !details && !design.photo;
    if (design.product && (!details || !asset.image)) throw new Error('Choose a product with a readable photograph.');
    if (imageOnly && !asset.image) throw new Error('Choose an image in the media library first.');
    let blob;
    try {
      if (raw) {
        const response = await fetchStaffFile(assetPreview(design.image, 'original'));
        if (!response.ok) throw new Error('The original image is unavailable.');
        blob = await response.blob();
      } else {
        await document.fonts?.ready;
        const output = document.createElement('canvas');
        drawCreative(output, { design, store, details, logo: logo.image, photo: asset.image, imageOnly });
        blob = await exportCreativeCanvas(output, encoding);
      }
    } catch (failure) {
      void creativeEvent('export-failed');
      throw failure;
    }
    const extension = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[blob.type] || 'png';
    const name = (design.title.trim() || 'surya-promotion') + '.' + extension;
    if (action === 'save') {
      const uploaded = await uploadCreative(new File([blob], name, { type: blob.type }), design.title.trim() || name, 'poster');
      try { commit(await persist({ ...design, image: uploaded._id })); }
      catch (failure) {
        refresh();
        change('image', uploaded._id);
        throw failure;
      }
      void creativeEvent('poster-export');
      return 'Poster artwork saved to your draft.';
    }
    const file = new File([blob], name, { type: blob.type });
    if (action === 'share' && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: design.title }); }
      catch (failure) { if (failure.name === 'AbortError') return 'Share cancelled.'; throw failure; }
    } else await saveCreativeFile(blob, name);
    if (!raw) void creativeEvent('poster-export');
    return action === 'share' ? 'Image ready to share.' : 'Image downloaded.';
  }
  return <section className="min-w-0 space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3 rounded-(--radius-panel) border border-line bg-elevated p-(--space-panel)">
      <div><h1 className="font-display text-3xl tracking-tight">Creative Studio</h1><p className="mt-1 text-sm text-muted">Create store artwork, manage imports and schedule approved campaigns.</p></div>
      <a className="secondary" href="https://www.canva.com/" target="_blank" rel="noreferrer">Open Canva <ArrowUpRight size={16}/></a>
    </header>
    <nav aria-label="Creative Studio views" className="flex flex-wrap gap-2">
      {panels.map(([key, label]) => <button type="button" key={key} aria-pressed={panel === key} className={panel === key ? 'primary' : 'secondary'} onClick={() => setPanel(key)}>{label}</button>)}
    </nav>
    {status && <p className={error ? 'form-error' : 'rounded-lg bg-tint px-3 py-2 text-sm text-ink'} role={error ? 'alert' : 'status'}>{status}</p>}
    {panel === 'media' && <CreativeMedia onUpload={refresh}/>}
    {panel === 'enhance' && <CreativeEnhancement originalPhoto={sourcePhoto} onAsset={refresh}/>}
    {panel === 'saved' && <div className="space-y-3">
      <button className="primary" onClick={() => loadDesign(newDesign())}><Paintbrush size={16}/> New design</button>
      {saved.isPending && <AdminLoading variant="text-cards" count={3} label="Loading saved designs"/>}
      {saved.error && <p role="alert" className="form-error">{saved.error.message}</p>}
      {saved.data?.length === 0 && <p className="muted">Saved designs will appear here.</p>}
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {saved.data?.map(row => <li key={row._id} className="min-w-0 rounded-2xl border border-line bg-card p-4">
          <h2 className="break-words font-semibold">{row.title}</h2>
          <p className="mt-1 text-sm text-muted">{row.template} · {row.placement === 'draft' ? 'Draft' : placementLabels[row.placement]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="secondary" onClick={() => loadDesign(row)}>Open</button>
            <button className="secondary" disabled={pending} onClick={() => void execute(async () => {
              const duplicate = await persist({ ...row, _id: undefined, title: (row.title.slice(0, 92) + ' copy') });
              commit(duplicate);
              return 'Design duplicated as a draft.';
            })}><Copy size={15}/> Duplicate</button>
            {row.canvaUrl && <a className="text-button px-2" href={row.canvaUrl} target="_blank" rel="noreferrer">Canva <ArrowUpRight size={14}/></a>}
          </div>
        </li>)}
      </ul>
    </div>}
    {panel === 'poster' && <>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(300px,.86fr)]">
        <div className="min-w-0 space-y-4 rounded-2xl border border-line bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl">Design settings</h2>
            <button className="secondary" onClick={() => loadDesign(newDesign())}>New design</button>
          </div>
          <fieldset disabled={locked || pending} className="space-y-2">
            <label className="field">Find an existing product<input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name, SKU or barcode"/></label>
            {found.isFetching && <p className="muted" role="status">Searching…</p>}
            {found.error && <p className="form-error" role="alert">{found.error.message}</p>}
            {settledSearch.length >= 2 && !found.isFetching && found.data?.items.length === 0 && <p className="muted">No products found.</p>}
            {settledSearch.length >= 2 && <ul className="max-h-52 divide-y divide-line overflow-auto">
              {found.data?.items.map(item => <li key={item._id}>
                <button className="min-h-11 w-full rounded-lg px-2 text-start text-sm hover:bg-tint" onClick={() => {
                  setDesign(row => ({ ...row, product: item._id, photo: '', image: '', config: { ...row.config, headline: item.name.slice(0, 100), variant: '' } }));
                  setDirty(true);
                  setSearch('');
                  setSettledSearch('');
                }}>{item.name} <span className="text-muted">{item.sku}</span></button>
              </li>)}
            </ul>}
            {product.data && <div className="flex flex-wrap items-center gap-2 text-sm">
              <strong>{product.data.name}</strong>
              {details?.selling && <span>{details.selling}</span>}
              <button className="text-button px-2" onClick={() => { change('product', ''); setConfig('variant', ''); }}>Clear product</button>
            </div>}
          </fieldset>
          <DesignControls {...{ design, change, setConfig }} product={product.data} categories={categories.data || []}
            disabled={locked || pending} chooseTemplate={template => {
              setDesign(row => ({ ...row, template, config: { ...creativeTemplates[template].config, variant: row.config.variant } }));
              setDirty(true);
            }}/>
          <div className="flex flex-wrap gap-2">
            <button className="primary" disabled={locked || pending || !design.title.trim()} onClick={() => void execute(async () => {
              commit(await persist());
              return 'Draft saved.';
            })}><Save size={16}/> Save draft</button>
            {design.canvaUrl && /^https:\/\/(www\.)?canva\.com\/design\//i.test(design.canvaUrl) &&
              <a className="secondary" href={design.canvaUrl} target="_blank" rel="noreferrer">Open design <ArrowUpRight size={16}/></a>}
          </div>
        </div>
        <div className="min-w-0 space-y-3 rounded-2xl border border-line bg-elevated p-4">
          <h2 className="font-display text-xl">Live preview</h2>
          {design.image && !design.product && !design.photo
            ? isNativeAdmin()
              ? <img src={savedArtwork} alt={design.title} className="mx-auto max-h-[440px] w-full rounded-xl bg-soft object-contain"/>
              : <CreativePicture src={assetPreview(design.image)} fallback={assetPreview(design.image, 'fallback')} alt={design.title} className="mx-auto max-h-[440px] w-full rounded-xl bg-soft object-contain"/>
            : <canvas ref={canvas} aria-label={design.title + ' poster preview'} role="img" className="mx-auto max-h-[440px] max-w-full rounded-xl object-contain"/>}
          {asset.failed && <p className="form-error" role="alert">Artwork could not be loaded.</p>}
          {design.product && !sourcePhoto && !product.isPending && <p className="muted">Choose a product with a photograph or attach an approved photo of this product.</p>}
          <label className="field max-w-44">Download format<select value={encoding} onChange={event => setEncoding(event.target.value)}>
            <option value="image/png">PNG</option><option value="image/webp">WebP</option>
          </select></label>
          <div className="flex flex-wrap gap-2">
            <button className="primary" disabled={pending || (!!(design.product || imageOnly) && !asset.image)} onClick={() => void execute(() => exportPoster('download'))}><Download size={16}/> Download</button>
            <button className="secondary" disabled={pending || (!!(design.product || imageOnly) && !asset.image)} onClick={() => void execute(() => exportPoster('share'))}><Share2 size={16}/> Share file</button>
            <button className="secondary" disabled={locked || pending || (!!(design.product || imageOnly) && !asset.image)} onClick={() => void execute(() => exportPoster('save'))}><ImagePlus size={16}/> Save rendered artwork</button>
          </div>
        </div>
      </div>
      {!locked && <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="cursor-pointer font-semibold">Attach design artwork</summary>
        <div className="mt-3 space-y-3">
          <p className="muted">For storefront heroes, upload artwork without text. The store displays the heading and button separately.</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="field">Artwork placement<select value={assetTarget} onChange={event => setAssetTarget(event.target.value)}>
              <option value="image">Main artwork</option><option value="mobileImage">Mobile composition</option><option value="photo">Poster source photo</option>
            </select></label>
            {design[assetTarget] && <button className="secondary" onClick={() => change(assetTarget, '')}>Remove attachment</button>}
            <label className="field">Store illustration<select value={localArtwork} onChange={event => setLocalArtwork(event.target.value)}>
              {heroArt.map(name => <option key={name} value={name}>{name.replaceAll('-', ' ')}</option>)}
            </select></label>
            <button className="secondary" disabled={pending} onClick={() => void execute(async () => {
              const format = assetTarget === 'mobileImage' ? 'mobile' : 'wide';
              const response = await fetch('/media/creative/hero-' + localArtwork + '-' + format + '.webp');
              if (!response.ok) throw new Error('The store illustration could not be loaded.');
              const blob = await response.blob();
              const name = localArtwork.replaceAll('-', ' ') + ' illustration (' + format + ')';
              const uploaded = await uploadCreative(new File([blob], localArtwork + '.webp', { type: blob.type }), name, 'upload');
              change(assetTarget, uploaded._id);
              refresh();
              return 'Illustration attached.';
            })}>Attach illustration</button>
          </div>
          <CreativeMedia selected={design[assetTarget]} onUpload={asset => change(assetTarget, asset._id)} onChoose={asset => change(assetTarget, asset._id)}/>
        </div>
      </details>}
      <details className="rounded-2xl border border-line bg-card p-4">
        <summary className="cursor-pointer font-semibold">Schedule and publish</summary>
        <div className="mt-3">
          {!design._id || dirty ? <p className="muted">Save your draft with artwork before approving a campaign.</p> :
            <CampaignControls key={design._id + design.placement} {...{ design, execute }} onDone={commit}/>}
        </div>
      </details>
    </>}
  </section>;
}

