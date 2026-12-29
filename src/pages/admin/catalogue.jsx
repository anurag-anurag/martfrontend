import { Link,useSearchParams } from 'react-router-dom';
import { useCallback,useEffect,useId,useRef,useState } from 'react';
import { ArchiveRestore,ArrowLeft,Boxes,Camera,Check,Copy,Download,Ellipsis,Eye,IndianRupee,Lock,Package,Pencil,Plus,Search,SlidersHorizontal,Sparkles,Trash2,Truck,Upload,X } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { api,imageFor,milli,moneyNumber,paise,parameters,price,qty,send } from "../../services/api.js";
import { isNativeAdmin } from '../../services/admin-native.js';
import { message } from "../../store/kiosk.js";
import { Dialog,Field,Pager,useAction,useAdmin,Select } from "../../components/ui/index.jsx";
import { Data,FormSection,ModalForm,Page,Panel,PhotoInput,Table,status,useCompactAdmin } from "../../components/admin/shared.jsx";

import { ALL_UNITS, priceLine } from '../../../Shared/pricing.mjs';
import { ProductPricing,initialProductPricing } from '../../components/admin/product-pricing.jsx';
import { initialUnitConfig, serializeUnitConfig } from '../../components/admin/unit-pricing-section.jsx';
import { ProductAutoFill } from '../../components/admin/product-autofill.jsx';
import { suggestFromProductName } from '../../services/product-name-autofill.js';
import { ProductGoogleSearch, ProductNameInput, ProductResearchStatus, useProductResearch } from '../../components/admin/product-research.jsx';
import { ModelInput } from '../../components/admin/model-input.jsx';
import { loadProductPages } from '../../services/product-pages.js';
import { createDefaultVariant } from '../../components/admin/product-variants-editor.jsx';
import { UnifiedProductConfiguration } from '../../components/admin/unified-product-config.jsx';
import { resolveShadeColor } from '../../utils/shade-colors.js';
import { lookupCatalogueSwatch } from '../../utils/makeup-swatches.js';
import { StockForm } from './inventory.jsx';

const icons = ['jewellery','plastic','grocery','kitchen','cleaning','personal','daily','misc'];
const slugShadeKey = (value = '') =>
  value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32);
const titleCaseWords = (value = '') =>
  String(value).replace(/(^|[\s&/+(%-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
const rates = value => Math.round(Number(value) * 100);
function useAutoHindiTranslate(englishName, initialHindiName) {
  const [nameHi, setNameHi] = useState(initialHindiName || '');
  const [translating, setTranslating] = useState(false);
  const manualRef = useRef(Boolean(initialHindiName?.trim()));
  const lastTranslatedSourceRef = useRef(englishName?.trim() || '');

  useEffect(() => {
    const source = (englishName || '').trim();
    if (manualRef.current) return;
    if (!source) {
      setNameHi('');
      lastTranslatedSourceRef.current = '';
      setTranslating(false);
      return;
    }
    if (source === lastTranslatedSourceRef.current) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setTranslating(true);
      try {
        const res = await api('/admin/translate?to=hi&text=' + encodeURIComponent(source), { signal: controller.signal });
        if (!controller.signal.aborted && !manualRef.current && res?.translated) {
          lastTranslatedSourceRef.current = source;
          setNameHi(res.translated);
        }
      } catch {
        /* Translation unavailable offline — keep field editable */
      } finally {
        if (!controller.signal.aborted) setTranslating(false);
      }
    }, 450);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [englishName]);

  const onHindiChange = (event) => {
    const val = event.target.value;
    setNameHi(val);
    manualRef.current = val.trim().length > 0;
  };

  return { nameHi, translating, onHindiChange };
}
function ActionMenu({ label,icon,children,className = '' }) {
  const [open,setOpen] = useState(false);
  const [position,setPosition] = useState(null);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  const placeMenu = useCallback(() => {
    const trigger = buttonRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const menuRect = menuRef.current?.getBoundingClientRect();
    const width = menuRect?.width || 188;
    const height = menuRect?.height || 168;
    const right = Math.max(8, Math.min(window.innerWidth - rect.right, window.innerWidth - width - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const openUp = spaceBelow < height && rect.top > height + 12;
    const top = openUp ? Math.max(8, rect.top - height - 6) : Math.min(window.innerHeight - height - 8, rect.bottom + 6);
    setPosition({ top, right });
  }, []);

  useEffect(() => {
    if (!open) return;
    placeMenu();
    const frame = requestAnimationFrame(placeMenu);
    const onPointer = event => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = event => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const onScrollOrResize = event => {
      if (event.type === 'scroll' && menuRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open, placeMenu]);

  return <div className={'admin-action-popover ' + className} ref={wrapRef}>
    <button
      ref={buttonRef}
      type="button"
      className="invoice-icon"
      aria-label={label}
      title={label}
      aria-haspopup="menu"
      aria-expanded={open}
      onClick={() => setOpen(value => !value)}
    >
      {icon}
    </button>
    {open && <div
      ref={menuRef}
      role="menu"
      className="admin-product-menu"
      style={position ? { top: position.top + 'px', right: position.right + 'px' } : { visibility: 'hidden', top: 0, right: 0 }}
    >
      {children(() => setOpen(false))}
    </div>}
  </div>;
}

export function Categories() {
  const query = useAdmin('categories','/admin/categories');
  const [edit,setEdit] = useState(null);
  const [archive,setArchive]=useState(null);
  const action=useAction();
  return <Page title="Categories" description="Organize the kiosk with categories and subcategories." actions={<button className="primary" onClick={() => setEdit({})}><Plus size={18}/> New category</button>}>
    <Panel title="Catalogue structure"><Data query={query} loading="categories">{rows => <Table rows={rows} columns={[['Category',row => <div className="table-product"><img src={row.image || '/media/' + row.icon + '.svg'} alt=""/><strong>{row.name}</strong></div>],['Hindi name','nameHi'],['Parent',row => rows.find(item => item._id === row.parent)?.name || 'Top level'],['Order','sort'],['Status',row => status(row.active ? 'active' : 'inactive')],['',row => <div className="invoice-actions" role="group" aria-label="Category actions"><button type="button" className="invoice-icon" aria-label="Edit" title="Edit category" onClick={() => setEdit(row)}><Pencil size={16}/></button>{row.active&&<button type="button" className="invoice-icon danger" aria-label="Archive" title="Archive category" onClick={()=>setArchive(row)}><Trash2 size={16}/></button>}</div>]]}/>}</Data></Panel>
    {edit && <CategoryForm row={edit} categories={query.data || []} onClose={() => setEdit(null)}/>}
    {archive && <ModalForm title="Archive category" onClose={()=>setArchive(null)} button={isNativeAdmin()?'Archive':'Archive category'} onSubmit={()=>action(()=>send('/admin/categories/'+archive._id,{},'DELETE'),'Category archived')}>
      {isNativeAdmin()?<p>Hide <strong>{archive.name}</strong> and its products from the storefront? You can reactivate the category in its editor.</p>
        :<p>Archive <strong>{archive.name}</strong>? This hides the category and its products from the storefront. Their records stay saved and you can reactivate the category in its editor.</p>}
    </ModalForm>}
  </Page>;
}
function CategoryForm({ row,categories,onClose }) {
  const action = useAction();
  const [englishName,setEnglishName] = useState(row.name || '');
  const { nameHi, translating, onHindiChange } = useAutoHindiTranslate(englishName, row.nameHi);
  const [images,setImages] = useState(row.image ? [row.image] : []);
  return <ModalForm title={row._id ? 'Edit category' : 'New category'} onClose={onClose} onSubmit={values => action(() => send('/admin/categories'+(row._id ? '/'+row._id : ''),{
    ...values,slug:values.slug || values.name.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),
    image:images[0] || '',parent:values.parent || null,sort:Number(values.sort),active:values.active === 'on',
  },row._id ? 'PUT' : 'POST'))}>
    <div className="grid gap-3 sm:grid-cols-2"><Field placeholder="Skin care" label="English name" name="name" value={englishName} onChange={event=>setEnglishName(titleCaseWords(event.target.value))} required/><div><Field placeholder="जैसे त्वचा की देखभाल" label="Hindi name" name="nameHi" value={nameHi} onChange={onHindiChange}/>{translating&&<small className="text-xs text-muted">Translating to Hindi…</small>}</div>
    <Field placeholder="skin-care" label="Slug (generated if empty)" name="slug" defaultValue={row.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*"/>
    <Field label="Parent category"><Select name="parent" defaultValue={row.parent || ''}><option value="">Top level</option>{categories.filter(category => !category.parent && category._id !== row._id).map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</Select></Field>
    <Field label="Category icon"><Select name="icon" defaultValue={row.icon || 'daily'}>{icons.map(icon => <option key={icon}>{icon}</option>)}</Select></Field>
    <Field placeholder="1" label="Sort order" name="sort" type="number" min="0" defaultValue={row.sort || 0}/></div>
    <Field label="Description"><textarea placeholder="Face washes, moisturisers and sunscreens" name="description" defaultValue={row.description}/></Field>
    <PhotoInput images={images} onChange={setImages}/><label><input type="checkbox" name="active" defaultChecked={row.active ?? true} onChange={event=>{
      if (row.active && !event.currentTarget.checked && !window.confirm(`Hide ${row.name} and its products from the storefront?`)) event.currentTarget.checked=true;
    }}/> Active on kiosk</label>
  </ModalForm>;
}
export function Catalogue({ store,pages }) {
  const compact=useCompactAdmin();
  const [params,setParams]=useSearchParams();
  const product=params.get('product');
  const shortcut=params.get('action');
  const linked=useAdmin('linked-product','/admin/products/item/'+product,!!product);
  const closeEditor=()=>{setEdit(null);if(product||shortcut==='add')setParams({}, {replace:true});};
  const [search,setSearch] = useState('');
  const [searchTerm,setSearchTerm]=useState('');
  const [category,setCategory]=useState('');
  const [stock,setStock]=useState('');
  const [page,setPage] = useState(1);
  const [edit,setEdit] = useState(null);
  const [movement,setMovement]=useState(null);
  const [preview,setPreview]=useState(null);
  const [archive,setArchive]=useState(null);
  const [removing,setRemoving]=useState(null);
  const [restoring,setRestoring]=useState(null);
  const [trash,setTrash]=useState(false);
  const [bulkConfirm,setBulkConfirm]=useState(null);
  const [picked,setPicked] = useState([]);
  const [bulk,setBulk] = useState('archived');
  const categories = useAdmin('categories','/admin/categories');
  const suppliers = useAdmin('suppliers','/admin/suppliers');
  const selectedCategory=categories.data?.find(row=>row._id===category);
  const filters={q:searchTerm,category:selectedCategory?.parent||category,...(trash&&{trash:'1'})};
  const filterLocally=!!stock||!!selectedCategory?.parent;
  const found=useAdmin('products','/admin/products?'+parameters({...filters,page,limit:30}),!filterLocally);
  const complete=useQuery({
    queryKey:['admin','products','filtered',filters],
    queryFn:({signal})=>loadProductPages('/admin/products',filters,signal),
    enabled:filterLocally,
  });
  const stockOf=row=>!row.available?'out':row.available<=row.threshold?'low':'in';
  const stockLabels={in:'In stock',low:'Low stock',out:'Out of stock'};
  const filtered=complete.data?.filter(row=>(!stock||stockOf(row)===stock)&&(!selectedCategory?.parent||row.subcategory===category));
  const query=filterLocally?{...complete,data:filtered&&{items:filtered.slice((page-1)*30,page*30),total:filtered.length}}:found;
  useEffect(()=>{
    const timer=setTimeout(()=>{setSearchTerm(search.trim());setPage(1);},220);
    return ()=>clearTimeout(timer);
  },[search]);
  useEffect(()=>{
    if(query.data&&page>Math.max(1,Math.ceil(query.data.total/30)))setPage(Math.max(1,Math.ceil(query.data.total/30)));
  },[page,query.data]);
  const importer = useRef(null);
  const searchInput = useRef(null);
  useEffect(()=>{if(shortcut==='find')searchInput.current?.focus();},[shortcut]);
  const action = useAction();
  const applyBulk = ({ ids,status }) => action(() => send('/admin/products/bulk',{ids,status})).then(() => setPicked([]));
  const changeView = value => {
    setTrash(value);
    setPicked([]);
    setPage(1);
  };
  const restoreButton = row => <button type="button" className="secondary" onClick={()=>setRestoring(row)}><ArchiveRestore size={15}/> Restore</button>;
  const change = id => setPicked(values => values.includes(id) ? values.filter(value => value !== id) : [...values,id].slice(0,100));
  const selectAll=rows=><input aria-label="Select products on this page" type="checkbox" checked={!!rows.length && rows.every(row => picked.includes(row._id))} onChange={event => {
    const ids=rows.map(row=>row._id);
    setPicked(event.target.checked?[...new Set([...picked,...ids])].slice(0,100):picked.filter(id=>!ids.includes(id)));
  }}/>;
  const categoryName=row=>categories.data?.find(item=>item._id===row.category)?.name||'—';
  const priceOf=row=>price(priceLine(row)?.sellingPrice??row.price,store.currency);
  const listedPrice=row=><div>
    <strong>{priceOf(row)}</strong>
    {row.mrp>(priceLine(row)?.sellingPrice??row.price)&&<small className="block text-muted">MRP <del>{price(row.mrp,store.currency)}</del></small>}
    {row.mrpUpdate?.hasPendingMrp && (
      <small className="block text-[11px] font-medium text-accent-text">
        {qty(row.mrpUpdate.currentQty)} @ {price(row.mrpUpdate.currentPrice, store.currency)} · Next {price(row.mrpUpdate.upcomingPrice, store.currency)}
      </small>
    )}
  </div>;
  const productActions=row=><div className="invoice-actions" role="group" aria-label="Product actions">
    <button type="button" className="invoice-icon" aria-label="Edit" title="Edit product" onClick={()=>setEdit(row)}><Pencil size={16}/></button>
    {pages.includes('inventory')&&<button type="button" className="invoice-icon" aria-label="Update stock" title="Update stock" onClick={()=>setMovement(row)}><Boxes size={16}/></button>}
    <button type="button" className="invoice-icon danger" aria-label="Move to Trash" title="Move product to Trash" onClick={()=>setRemoving(row)}><Trash2 size={16}/></button>
    <ActionMenu label="More actions" icon={<Ellipsis size={17}/>}>
      {close=><>
        <button type="button" role="menuitem" className="admin-menu-item" onClick={()=>{close();setPreview(row);}}><Eye size={16}/><span>View product</span></button>
        {pages.includes('generation')&&<Link role="menuitem" className="admin-menu-item" to={'/admin/generation?product='+row._id} onClick={close}><Boxes size={16}/><span>3D previews</span></Link>}
        {row.status!=='archived'&&<button type="button" role="menuitem" className="admin-menu-item danger" onClick={()=>{close();setArchive(row);}}><Trash2 size={16}/><span>Archive product</span></button>}
        {compact&&<label className="admin-menu-check"><input type="checkbox" checked={picked.includes(row._id)} onChange={()=>change(row._id)}/><span>Select for bulk edit</span></label>}
      </>}
    </ActionMenu>
  </div>;
  const editor=edit||linked.data||(shortcut==='add'?{}:null);
  const viewAction = (
    <button type="button" className="secondary admin-catalogue-view-action" aria-label={trash ? 'Back to catalogue' : undefined} onClick={() => changeView(!trash)}>
      {trash ? <><ArrowLeft size={16} aria-hidden="true"/> {compact ? 'Back' : 'Back to catalogue'}</> : <><Trash2 size={16} aria-hidden="true"/> Trash</>}
    </button>
  );
  const searchField = (
    <div className="search small-search">
      <Search size={17}/>
      <input ref={searchInput} aria-label="Search products" placeholder="Name, SKU or barcode" value={search} onChange={event=>setSearch(event.target.value)}/>
      {compact && search && (
        <button type="button" className="icon-button adm-search-clear" aria-label="Clear search" onClick={()=>setSearch('')}>
          <X size={15}/>
        </button>
      )}
    </div>
  );
  const catalogueContent = (
    <>
      {trash&&<p className="text-sm text-muted">Restore deleted products within 30 days.</p>}
      <div className={compact ? 'adm-mobile-search-bar' : 'admin-management-filters'}>
        {compact ? <div className="adm-catalogue-search-row">{searchField}{viewAction}</div> : searchField}
        <div className="admin-filter-fields">
          {!compact && <SlidersHorizontal size={17}/>}
          <Select aria-label="Category filter" value={category} onChange={event=>{setCategory(event.target.value);setPage(1);}}><option value="">All categories</option>
            {categories.data?.map(row=><option key={row._id} value={row._id}>{row.parent?(categories.data.find(group=>group._id===row.parent)?.name||'')+' / ':''}{row.name}</option>)}
          </Select>
          {!compact && <Select aria-label="Stock filter" value={stock} onChange={event=>{setStock(event.target.value);setPage(1);}}><option value="">All stock</option>
            {Object.entries(stockLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </Select>}
        </div>
      </div>
      {compact && (
        <div className="adm-stock-pills" role="group" aria-label="Filter by stock status">
          {[['', 'All'], ...Object.entries(stockLabels)].map(([key, label]) => (
            <button
              key={key || 'all'}
              type="button"
              aria-pressed={stock === key}
              className="adm-chip"
              onClick={() => { setStock(key); setPage(1); }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className={compact ? 'adm-mobile-quick-links' : 'admin-catalogue-tools'}>
        {[['categories','Categories',SlidersHorizontal],['inventory','Inventory',Boxes],['generation','3D View',Eye]].filter(([route])=>pages.includes(route)).map(([route,label,Icon])=>
          <Link key={route} aria-label={label} title={label} className={compact ? 'adm-quick-link-pill' : 'text-button'} to={'/admin/'+route}><Icon size={15}/><span className="admin-action-label">{compact ? label : (label === '3D View' ? '3D management' : label)}</span></Link>)}
      </div>
      {!trash&&picked.length > 0 && <div className="flex flex-wrap items-center gap-2.5 bulk-tools"><strong>{picked.length} selected</strong><Select value={bulk} onChange={event => setBulk(event.target.value)} aria-label="Bulk product status"><option value="archived">Archive</option><option value="draft">Set draft</option><option value="active">Activate</option></Select><button className="secondary" onClick={() => {
        const requested={ids:picked,status:bulk};
        if(bulk==='active')void applyBulk(requested).catch(()=>{});
        else setBulkConfirm(requested);
      }}>Apply status</button><button className="text-button" onClick={() => setPicked([])}>Clear selection</button></div>}
      <Data query={query} loading={trash?'trash':'products'}>{data => <>{trash?<Table rows={data.items} empty="Trash is empty" columns={[
        ['Product',row=><div><strong>{row.name}</strong><small className="block text-muted">{row.sku}</small></div>],
        ['Scheduled removal',row=>row.purgeAt?new Date(row.purgeAt).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'}):'Kept for billing history'],
        ['',restoreButton],
      ]}/>:(!compact||!data.items.length)?<Table rows={data.items} empty="No products found" stackOnPhone={false} className="admin-catalogue-table" columns={[[selectAll(data.items),row => <input type="checkbox" aria-label={'Select ' + row.name} checked={picked.includes(row._id)} onChange={() => change(row._id)}/>],
      ['Product',row => <div className="table-product"><img src={imageFor(row,categories.data)} alt=""/><div><strong>{row.name}</strong><small>{row.sku}</small></div></div>],
      ['Category',categoryName],['Selling price',listedPrice],['Stock',row => (
          <div className="admin-stock-copy">
            <span>{qty(row.available)}</span>
            <small className="admin-stock" data-stock={stockOf(row)}>{stockLabels[stockOf(row)]}</small>
          </div>
      )],['Status',row => status(row.status)],['',productActions]]}/>:
      <div className="adm-mobile-product-list">
        <div className="adm-mobile-list-meta">
          <label className="flex min-h-9 items-center gap-2 text-xs font-semibold text-muted">{selectAll(data.items)}<span>Select all</span></label>
          <span className="text-xs font-semibold text-muted">{data.items.length} shown</span>
        </div>
        <ul className="admin-card-list admin-product-cards">{data.items.map(row=>{
          const st=stockOf(row);
          const quoteRow = priceLine(row);
          const sellAmt = quoteRow?.sellingPrice ?? row.price;
          return <li className="adm-mobile-product-card" key={row._id}>
            <div className="adm-mpc-main" role="button" tabIndex={0} onClick={()=>setPreview(row)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' ') {e.preventDefault();setPreview(row);}}}>
              <div className="adm-mpc-thumb">
                <img src={imageFor(row,categories.data)} alt="" loading="lazy"/>
              </div>
              <div className="adm-mpc-info">
                <div className="adm-mpc-title-row">
                  <strong>{row.name}</strong>
                  <span className="adm-mpc-stock-badge" data-stock={st}>{stockLabels[st]}</span>
                </div>
                <small className="adm-mpc-sub">{row.sku}</small>
                <div className="adm-mpc-price-row">
                  <strong className="adm-mpc-price">{price(sellAmt, store.currency)}</strong>
                  {row.mrp > sellAmt && <del className="adm-mpc-mrp">{price(row.mrp, store.currency)}</del>}
                  {quoteRow?.percent > 0 && <span className="adm-mpc-off">{quoteRow.percent}% OFF</span>}
                  {row.mrpUpdate?.hasPendingMrp && <span className="adm-mpc-off">Next {price(row.mrpUpdate.upcomingPrice, store.currency)}</span>}
                  <span className="adm-mpc-qty" aria-label={`Stock: ${qty(row.available)}`}>{qty(row.available)}</span>
                </div>
              </div>
            </div>
            <div className="adm-mpc-actions">
              <button type="button" className="adm-mpc-btn" onClick={()=>setEdit(row)}><Pencil size={14}/><span>Edit</span></button>
              {pages.includes('inventory')&&<button type="button" className="adm-mpc-btn" onClick={()=>setMovement(row)}><Boxes size={14}/><span>Stock</span></button>}
              <button type="button" className="adm-mpc-btn" onClick={()=>setPreview(row)}><Eye size={14}/><span>View</span></button>
              <ActionMenu className="adm-mpc-more" label="More actions" icon={<Ellipsis size={16}/>}>
                {close=><>
                  {pages.includes('generation')&&<Link role="menuitem" className="admin-menu-item" to={'/admin/generation?product='+row._id} onClick={close}><Boxes size={16}/><span>3D previews</span></Link>}
                  {row.status!=='archived'&&<button type="button" role="menuitem" className="admin-menu-item" onClick={()=>{close();setArchive(row);}}><Trash2 size={16}/><span>Archive</span></button>}
                  <button type="button" role="menuitem" className="admin-menu-item danger" onClick={()=>{close();setRemoving(row);}}><Trash2 size={16}/><span>Move to Trash</span></button>
                  <label className="admin-menu-check"><input type="checkbox" checked={picked.includes(row._id)} onChange={()=>change(row._id)}/><span>Select for bulk edit</span></label>
                </>}
              </ActionMenu>
            </div>
          </li>;
        })}</ul>
      </div>}
      <Pager page={page} pages={Math.ceil(data.total/30)} onPage={setPage}/></>}</Data>
    </>
  );
  const productCount = query.data && `${query.data.total} ${trash?'in Trash':searchTerm||category||stock?'matching products':'products in catalogue'}`;
  return <Page title="Products" description={compact ? productCount : undefined} actions={<div className="admin-catalogue-toolbar">
    {!compact && <span className="text-sm text-muted" aria-live="polite">{productCount}</span>}
    <input hidden type="file" ref={importer} accept=".csv,text/csv" onChange={async event => {
      const file = event.target.files?.[0];event.target.value = '';
      if (!file) return;
      if (file.size > 900000) return message('Choose a CSV under 900 KB.','error');
      try {await action(async () => send('/admin/products/import',{ csv:await file.text() }),'Products imported');} catch { /* Error is shown by the action. */ }
    }}/>
    <div className="admin-catalogue-desktop">
      <a className="secondary" href="/api/admin/products.csv"><Download size={17}/>Export CSV</a>
      <button className="secondary" onClick={()=>importer.current.click()}><Upload size={17}/>Import CSV</button>
    </div>
    {!compact && <button className="primary" onClick={() => setEdit({})}><Plus size={18}/> Add product</button>}
    <ActionMenu className="admin-catalogue-mobile" label="Catalogue actions" icon={<Ellipsis size={17}/>}>
      {close=><>
        <a role="menuitem" className="admin-menu-item" href="/api/admin/products.csv" onClick={close}><Download size={16}/><span>Export CSV</span></a>
        <button type="button" role="menuitem" className="admin-menu-item" onClick={()=>{close();importer.current.click();}}><Upload size={16}/><span>Import CSV</span></button>
      </>}
    </ActionMenu>
  </div>}>
    {compact ? <div className="adm-mobile-catalogue-shell">{catalogueContent}</div> : <Panel title={trash ? 'Trash' : 'Product catalogue'} aside={viewAction}>{catalogueContent}</Panel>}
    {compact && (
      <button type="button" className="adm-fab" aria-label="Add product" onClick={() => setEdit({})}>
        <Plus size={20} strokeWidth={2.4}/><span>Add product</span>
      </button>
    )}
    {product&&linked.isError&&<p role="alert" className="form-error">Product could not be opened. <button className="text-button" onClick={closeEditor}>Dismiss</button></p>}
    {editor && <ProductForm key={editor._id||'new'} row={editor} currency={store.currency} categories={categories.data || []} suppliers={suppliers.data || []} onClose={closeEditor} onOpenExisting={setEdit}/>}
    {movement&&<StockForm initial={movement._id} initialRecord={movement} currency={store.currency} onClose={()=>setMovement(null)}/>}
    {preview&&<Dialog wide fixedHeader fullscreenMobile={compact} className={compact ? 'admin-sheet' : ''} title={preview.name} onClose={()=>setPreview(null)} footer={compact ? (
      <div className="flex w-full gap-2">
        <button type="button" className="secondary flex-1" onClick={()=>{const target=preview;setPreview(null);setEdit(target);}}><Pencil size={16}/> Edit</button>
        {pages.includes('inventory')&&<button type="button" className="primary flex-1" onClick={()=>{const target=preview;setPreview(null);setMovement(target);}}><Boxes size={16}/> Update stock</button>}
      </div>
    ) : undefined}>
      <div className="grid gap-3">
        <div className="adm-product-detail-hero">
          <img src={imageFor(preview,categories.data)} alt={preview.name}/>
        </div>
        <div className="admin-record-summary">
          <span className="adm-category-pill">{categoryName(preview)}</span>
          {listedPrice(preview)}
          <span className="admin-stock" data-stock={stockOf(preview)}>{qty(preview.available)} {preview.unit} · {stockLabels[stockOf(preview)]}</span>
          <small className="text-muted">SKU {preview.sku}{preview.barcode ? ` · ${preview.barcode}` : ''}</small>
        </div>
        {(preview.variants?.length > 0) && (
          <div className="grid gap-1.5">
            {preview.variants.filter(v => !v.archived).map(v => (
              <div key={v.key || v.name} className="flex items-center justify-between gap-2 rounded-xl border border-line bg-soft/60 px-2.5 py-2 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  {v.images?.[0] ? <img src={v.images[0]} alt="" className="size-8 shrink-0 rounded-md bg-white object-contain p-0.5"/>
                    : v.color ? <span className="size-4 shrink-0 rounded-full border border-black/15" style={{ background: v.color }} />
                    : null}
                  <div className="min-w-0">
                    <strong className="block truncate">{v.name}</strong>
                    {v.sku && <small className="font-mono text-muted">{v.sku}</small>}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <strong>{price(v.price ?? preview.price, store.currency)}</strong>
                  <small className="block text-muted">{qty(preview.stock?.[v.key] ?? 0)} {preview.unit}</small>
                </div>
              </div>
            ))}
          </div>
        )}
        {preview.description&&<p className="text-sm text-muted leading-relaxed">{preview.description}</p>}
      </div>
    </Dialog>}
    {archive&&<ModalForm title="Archive product" button="Archive product" onClose={()=>setArchive(null)}
      onSubmit={()=>action(()=>send('/admin/products/'+archive._id,undefined,'DELETE'),'Product archived')}>
      <p>Archive <strong>{archive.name}</strong>? This removes it from the storefront and new bills. Existing invoices retain the product details.</p>
    </ModalForm>}
    {removing&&<ModalForm title="Move product to Trash" button="Move to Trash" onClose={()=>setRemoving(null)}
      onSubmit={()=>action(()=>send('/admin/products/'+removing._id+'/trash',undefined,'DELETE'),'Moved to Trash')}>
      <p>Move <strong>{removing.name}</strong> ({removing.sku}) to Trash? It disappears from the catalogue and POS. You can restore the product and its stock within 30 days. Products with sales or purchase history can be archived.</p>
    </ModalForm>}
    {restoring&&<ModalForm title="Restore product" button="Restore product" onClose={()=>setRestoring(null)}
      onSubmit={()=>action(()=>send('/admin/products/'+restoring._id+'/restore',{}),'Product restored')}>
      <p>Restore <strong>{restoring.name}</strong> to its previous status?</p>
    </ModalForm>}
    {bulkConfirm&&<ModalForm title={bulkConfirm.status==='archived'?'Archive selected products':'Set selected products to draft'}
      button="Confirm status change" onClose={()=>setBulkConfirm(null)} onSubmit={()=>applyBulk(bulkConfirm)}>
      <p>Hide {bulkConfirm.ids.length} selected {bulkConfirm.ids.length===1?'product':'products'} from the storefront and POS? Their records will stay saved.</p>
    </ModalForm>}
  </Page>;
}
function SkuField({ isNew,existingSku,previewQuery }) {
  const id=useId();
  const hintId=id+'-hint';
  const [copied,setCopied]=useState(false);
  const timerRef=useRef(null);
  useEffect(()=>()=>clearTimeout(timerRef.current),[]);
  const loading=isNew&&previewQuery.isPending;
  const value=isNew?(loading?'Generating SKU...':(previewQuery.data?.sku||'')):(existingSku||'');
  const canCopy=!!value&&!loading;
  const copySku=async()=>{
    if(!canCopy)return;
    try{
      if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
      else{
        const temp=document.createElement('textarea');
        temp.value=value;
        temp.setAttribute('readonly','');
        temp.style.position='fixed';
        temp.style.opacity='0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        temp.remove();
      }
      setCopied(true);
      message('SKU copied: '+value);
      clearTimeout(timerRef.current);
      timerRef.current=setTimeout(()=>setCopied(false),1500);
    }catch{
      message('Could not copy SKU.','error');
    }
  };
  const blockEdit=event=>event.preventDefault();
  return <div className="field">
    <label htmlFor={id}>SKU</label>
    <div className="sku-field">
      <Lock size={16} className="shrink-0 text-muted" aria-hidden="true"/>
      <input
        id={id}
        type="text"
        readOnly
        aria-readonly="true"
        aria-describedby={hintId}
        value={value}
        placeholder={isNew?'Generating SKU...':'Product SKU'}
        onChange={()=>{}}
        onKeyDown={event=>{
          if(event.key==='Tab'||event.key==='Escape')return;
          if((event.ctrlKey||event.metaKey)&&['c','a'].includes(event.key.toLowerCase()))return;
          event.preventDefault();
        }}
        onBeforeInput={blockEdit}
        onPaste={blockEdit}
        onCut={blockEdit}
        onDrop={blockEdit}
      />
      <button
        type="button"
        className="icon-button sku-copy-button"
        aria-label={copied?'SKU copied':'Copy SKU'}
        title={copied?'Copied':'Copy SKU'}
        disabled={!canCopy}
        onClick={copySku}
      >
        {copied?<Check size={16}/>:<Copy size={16}/>}
      </button>
    </div>
    <small id={hintId} className="text-xs text-muted">SKU is automatically generated and cannot be edited.</small>
    {isNew&&previewQuery.isError&&<small role="status" className="text-xs text-muted">Preview unavailable — final SKU will be assigned when saved.</small>}
  </div>;
}
function ProductForm({ row,currency,categories,suppliers,onClose,onOpenExisting }) {
  const compact = useCompactAdmin();
  const action = useAction();
  const [productStatus,setProductStatus]=useState(row.status||'active');
  const skuQuery=useQuery({
    queryKey:['admin','next-sku'],
    queryFn:({signal})=>api('/admin/products/next-sku',{signal}),
    enabled:!row._id,
    staleTime:0,
    gcTime:0,
    refetchOnMount:'always',
  });
  const [category,setCategory] = useState(row.category || '');
  const [subcategory,setSubcategory]=useState(row.subcategory||'');
  const [details,setDetails]=useState(()=>({
    name:row.name||'',brand:row.brand||'',barcode:row.barcode||'',description:row.description||'',
    tags:row.tags?.join(', ')||'',searchKeywords:row.searchKeywords?.join(', ')||'',
  }));
  const [detectedBarcode,setDetectedBarcode]=useState('');
  const [images,setImages] = useState(row.images || []);
  const [spinImages,setSpinImages] = useState(row.spinImages || []);
  const [modelPath,setModelPath] = useState(row.modelPath || '');
  const [illustrative,setIllustrative] = useState(!!row.modelIllustrative);
  const [variantsEnabled,setVariantsEnabled] = useState(() => Boolean(row.variantsEnabled || row.variants?.length));
  const [variantType,setVariantType] = useState(() => row.variantType || (row.variants?.some(v => v.images?.length) ? 'design' : row.variants?.some(v => v.color) ? 'shade' : row.variants?.length ? 'size' : 'design'));
  const [sameVariantPrice,setSameVariantPrice] = useState(() => Boolean(row.sameVariantPrice));
  const [variantSpecificUnits,setVariantSpecificUnits] = useState(() => Boolean(row.variantSpecificUnits));
  const [variantAttributes,setVariantAttributes] = useState(() => row.variantAttributes || []);
  const [configExpanded,setConfigExpanded] = useState(false);
  const [openSubsections,setOpenSubsections] = useState(() => ({}));
  const [variantSelectionRequired,setVariantSelectionRequired] = useState(() => row.variantSelectionRequired);
  const [migrateParent,setMigrateParent] = useState(false);
  const [savedKeys] = useState(() => new Set((row.variants || []).map(v => v.key)));
  const [variants,setVariants] = useState(() => (row.variants || []).map(v => ({
    ...v,
    openingQty: row._id && row.stock?.[v.key] ? String(qty(row.stock[v.key])) : '',
  })));
  const [pricing,setPricing]=useState(()=>initialProductPricing(row));
  const [pricingChanged,setPricingChanged]=useState(false);
  const [newArrival,setNewArrival]=useState(!!row.newArrival);
  const [baseUnit,setBaseUnit]=useState(row.unit||'piece');
  const [netQuantity,setNetQuantity]=useState(row.netQuantity===undefined||row.netQuantity===null?'':String(row.netQuantity));
  const [netUnit,setNetUnit]=useState(row.netUnit||'');
  const [purchaseInput,setPurchaseInput]=useState(row.purchasePrice===undefined?'':String(moneyNumber(row.purchasePrice)));
  const [openingLoose,setOpeningLoose]=useState('');
  const [unitConfig,setUnitConfig]=useState(()=>initialUnitConfig(row));
  const [nameHints,setNameHints]=useState(null);
  const [autoFilledNotice,setAutoFilledNotice]=useState('');
  const editedRef=useRef({category:!!row.category,brand:!!row.brand,tags:!!row.tags?.length,searchKeywords:!!row.searchKeywords?.length});
  const { nameHi, translating, onHindiChange } = useAutoHindiTranslate(details.name, row.nameHi);
  const changePricing=value=>{setPricing(value);setPricingChanged(true);};
  const changeDetail=(key,value,manual=true)=>{
    if(manual)editedRef.current[key]=true;
    const formatted = ['name', 'brand', 'tags', 'searchKeywords'].includes(key) ? titleCaseWords(value) : value;
    setDetails(current=>({...current,[key]:formatted}));
  };
  const captureBarcode=useCallback(value=>{
    setDetectedBarcode(value);
    setDetails(current=>current.barcode.trim()?current:{...current,barcode:value});
  },[]);
  useEffect(()=>{
    if(row._id)return;
    const timer=setTimeout(()=>{
      const suggestion=suggestFromProductName(details.name,categories);
      setNameHints(suggestion);
      if(!suggestion)return;
      const filled=[];
      if(suggestion.category&&!editedRef.current.category){
        setCategory(suggestion.category);
        setSubcategory('');
        filled.push('category');
      }
      setDetails(current=>{
        const next={...current};
        for(const field of ['brand','tags','searchKeywords']){
          if(suggestion[field]&&!editedRef.current[field]){
            next[field]=titleCaseWords(suggestion[field]);
            filled.push(field);
          }
        }
        return next;
      });
      if(filled.length)setAutoFilledNotice(`Auto-filled ${filled.join(', ')} from name`);
    },320);
    return ()=>clearTimeout(timer);
  },[details.name,categories,row._id]);
  const researchSize=Number(netQuantity)>0&&netUnit?netQuantity+' '+netUnit:'';
  const research=useProductResearch({enabled:!row._id&&!details.description.trim(),automatic:!editedRef.current.description,
    name:details.name,size:researchSize,brand:editedRef.current.brand?details.brand.trim():''});
  const description=details.description.trim()?details.description:(research.result?.description||details.description);
  const productName=details.name.trim();
  const showGoogle=Boolean(productName)&&(row._id||(!research.finding&&!description.trim()
    && (research.failed||research.result||(!research.canFetch&&productName.length>=3))));
  const searchBrand=editedRef.current.brand?details.brand.trim():'';
  const searchVariant=variants.length===1?variants[0].name:'';
  const googleSearch=[productName,...[searchBrand,researchSize,searchVariant].filter(term=>term
    && !productName.toLowerCase().replace(/\s+/g,'').includes(term.toLowerCase().replace(/\s+/g,''))),'ingredients and specifications'].join(' ');
  const researchHint=research.finding||research.result||research.failed||showGoogle
    ? <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ProductResearchStatus {...research}/>
      {showGoogle&&<ProductGoogleSearch text={googleSearch}/>}
    </span>
    : undefined;
  const applySuggestion=(field,value)=>{
    if(field==='category'&&!category)setCategory(value);
    else if(field==='subcategory'&&!subcategory&&categories.some(row=>row._id===value&&row.parent===category))setSubcategory(value);
    else if(field==='mrp'&&pricing.mrp==='')changePricing({...pricing,mrp:value});
    else if(Object.hasOwn(details,field)&&!details[field].trim())changeDetail(field,value);
  };
  const number = (key,label,convert = moneyNumber,step = '.01',extra = {}) => <Field label={label} name={key} type="number" step={step} min="0" defaultValue={row[key] === undefined ? undefined : convert(row[key])} {...extra}/>;
  const shadeTypeHints = [details.name, categories.find(item => item._id === subcategory)?.name,
    categories.find(item => item._id === category)?.name];
  const isShadeType = String(variantType || '').toLowerCase() === 'shade';
  const isSizeType = String(variantType || '').toLowerCase() === 'size';
  const handleToggleVariants = (nextEnabled, explicitType) => {
    const activeType = explicitType ?? variantType ?? 'design';
    setVariantsEnabled(nextEnabled);
    if (nextEnabled && variants.length === 0 && images.length > 0 && activeType !== 'shade' && activeType !== 'size') {
      setVariants(images.map((src, idx) => createDefaultVariant(idx, activeType, { images: [src] })));
    }
  };
  const handleImagesChange = nextImages => {
    setImages(nextImages);
    if (variantsEnabled && !isShadeType && !isSizeType) {
      const assigned = new Set(variants.flatMap(v => v.images || []));
      const fresh = nextImages.filter(src => src && !assigned.has(src));
      if (fresh.length) {
        setVariants(prev => [
          ...prev,
          ...fresh.map((src, idx) => createDefaultVariant(prev.length + idx, variantType || 'design', { images: [src] })),
        ]);
      }
    }
  };
  const openConfigSection = (subKey) => {
    setConfigExpanded(true);
    setOpenSubsections(prev => ({ ...prev, [subKey]: true }));
    requestAnimationFrame(() => {
      document.getElementById(`upc-${subKey}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
    });
  };
  const failInSection = (subKey, errorMessage) => {
    openConfigSection(subKey);
    throw new Error(errorMessage);
  };
  const totalVariantOpening = variants
    .filter(v => !v.archived && v.active !== false)
    .reduce((sum, v) => sum + (Number(v.openingQty) > 0 ? Number(v.openingQty) : 0), 0);
  return <ModalForm wide compact fullscreenMobile protectDraft subtitle={row._id ? (row.sku || 'Edit listing') : 'New catalogue item'} title={row._id ? 'Edit product' : 'Add product'} onClose={onClose} onSubmit={async values => {
    const activeDraft = variantsEnabled ? variants : [];
    const subForType = isShadeType ? 'shades-colours' : isSizeType ? 'size-variants' : ['design', 'model', 'character', 'colour'].includes(String(variantType || '').toLowerCase()) ? 'photo-designs' : 'custom-variants';
    const firstSizedPrice=activeDraft.find(v=>!v.archived&&v.price!==''&&v.price!==undefined);
    const effectiveSelling=pricing.selling!==''?pricing.selling:(firstSizedPrice?String(moneyNumber(firstSizedPrice.price)):'');
    const effectiveMrp=pricing.mrp!==''?pricing.mrp:(firstSizedPrice?.mrp?String(moneyNumber(firstSizedPrice.mrp)):'');
    if(effectiveSelling==='')throw new Error('Enter a selling price or calculate one from the discount.');
    const { initial,batch,manufacturedAt,expiresAt,tags,searchKeywords,...form } = values;
    delete form.sku;
    if (unitConfig.multiUnitEnabled) {
      for (const u of unitConfig.sellingUnits) {
        if (!u.name?.trim()) failInSection('selling-units', 'Enter a name for every selling unit.');
        if (!(Number(u.conversion) > 0)) failInSection('selling-units', `Enter how many ${baseUnit}s are included in "${u.name || 'unit'}".`);
        if (u.price === '' || Number(u.price) < 0) failInSection('selling-units', `Enter a selling price for "${u.name || 'unit'}".`);
      }
    }
    if (unitConfig.quantityOffersEnabled) {
      for (const r of unitConfig.quantityRules) {
        if (r.active !== false && r.scopePending && variantsEnabled && activeDraft.some(v => !v.archived && v.active !== false)) {
          failInSection('quantity-pricing', 'Choose which size or variant each active offer applies to.');
        }
        if (r.active !== false && (!(Number(r.minQuantity) >= 1) || r.value === '' || Number(r.value) < 0)) {
          failInSection('quantity-pricing', 'Enter valid minimum quantity and offer value for active pricing rules.');
        }
      }
    }
    const serializedUnits=serializeUnitConfig({...unitConfig,unit:baseUnit},effectiveSelling,purchaseInput);
    const sellingUnitKeys = new Set(serializedUnits.sellingUnits.map(unit => unit.key));
    const terms=value=>[...new Set(value.split(',').map(item=>item.trim()).filter(Boolean))];
    const usedKeys = new Set();
    const seenCombos = new Set();
    const normalizedVariants = activeDraft.map((item, idx) => {
      if (!item.name?.trim()) failInSection(subForType, 'Enter a name for variant #' + (idx + 1) + '.');
      if (subForType === 'photo-designs' && !(item.images?.length > 0)) {
        failInSection('photo-designs', `Select or upload a photo for "${item.name.trim()}".`);
      }
      const suggestedColor = isShadeType ? (lookupCatalogueSwatch(item.name, details) || resolveShadeColor(item.name, shadeTypeHints)) : '';
      const resolvedColor = item.matchShadeName ? suggestedColor : (item.color || '');
      if (isShadeType && !resolvedColor) failInSection('shades-colours', 'Choose a color for “' + item.name.trim() + '”.');
      const resolvedPrice = sameVariantPrice || item.price === '' || item.price === undefined ? undefined : Number(item.price);
      const resolvedMrp = sameVariantPrice || item.mrp === '' || item.mrp === undefined ? undefined : Number(item.mrp);
      if (resolvedMrp !== undefined && resolvedMrp > 0 && resolvedMrp < (resolvedPrice ?? paise(effectiveSelling))) {
        failInSection(subForType, `MRP cannot be below selling price for "${item.name.trim()}".`);
      }
      if (!item.archived && variantAttributes.length >= 2) {
        const sig = (item.attributes || []).map(a => `${a.name.toLowerCase()}=${a.value.toLowerCase()}`).sort().join('|');
        if (!sig || item.attributes?.some(a => !a.value?.trim())) {
          failInSection('custom-variants', `Fill all attribute values for "${item.name.trim()}".`);
        }
        if (seenCombos.has(sig)) failInSection('custom-variants', `Duplicate attribute combination for "${item.name.trim()}".`);
        seenCombos.add(sig);
      }
      const rawKey = item.key || slugShadeKey(item.name) || 'var-' + (idx + 1);
      let uniqueKey = rawKey;
      let suffix = 2;
      while (usedKeys.has(uniqueKey) || uniqueKey === 'base') {
        uniqueKey = rawKey.slice(0, 32) + '-' + suffix++;
      }
      usedKeys.add(uniqueKey);
      return {
        key: uniqueKey,
        ...(item.sku ? { sku: item.sku } : {}),
        name: item.name.trim(),
        variantType: item.variantType || variantType || 'design',
        images: Array.isArray(item.images) ? item.images : [],
        color: resolvedColor || '',
        size: item.size || '',
        ...(item.sizeGroup?.trim() ? { sizeGroup: item.sizeGroup.trim() } : {}),
        shadeNumber: item.shadeNumber || '',
        finish: item.finish || '',
        barcode: item.barcode || '',
        price: resolvedPrice,
        mrp: resolvedMrp,
        ...(item.attributes?.length && variantAttributes.length >= 2 ? { attributes: item.attributes } : {}),
        ...(Array.isArray(item.allowedUnitKeys) ? { allowedUnitKeys: item.allowedUnitKeys.filter(key => sellingUnitKeys.has(key)) } : {}),
        sortOrder: idx,
        isDefault: Boolean(item.isDefault),
        active: item.active !== false && !item.archived,
        archived: Boolean(item.archived),
      };
    });
    const resolvedImages = images.length
      ? images.slice(0, 10)
      : [...new Set(normalizedVariants.filter(v => !v.archived).flatMap(v => v.images || []))].slice(0, 10);
    const body = { ...form,unit:baseUnit,category,tags:terms(tags),searchKeywords:terms(searchKeywords),subcategory:form.subcategory || null,supplier:form.supplier || null,images:resolvedImages,spinImages,modelPath,modelIllustrative:!!modelPath && illustrative,
      variantsEnabled: Boolean(variantsEnabled && normalizedVariants.length),
      variantType: variantsEnabled ? variantType : '',
      sameVariantPrice: Boolean(sameVariantPrice),
      variantSpecificUnits: Boolean(variantSpecificUnits),
      ...(serializedUnits.baseAllowedUnitKeys && { baseAllowedUnitKeys: serializedUnits.baseAllowedUnitKeys }),
      ...(variantAttributes.length >= 2 ? { variantAttributes } : { variantAttributes: [] }),
      ...(variantsEnabled && variantType === 'size' && normalizedVariants.some(v => !v.archived && v.active && v.sizeGroup)
        ? { variantSelectionRequired: true }
        : variantSelectionRequired !== undefined ? { variantSelectionRequired } : {}),
      variants:normalizedVariants,tax:rates(form.tax),purchasePrice:paise(purchaseInput),
      multiUnitEnabled:serializedUnits.multiUnitEnabled,autoPackPricing:serializedUnits.autoPackPricing,quantityOffersEnabled:serializedUnits.quantityOffersEnabled,sealedPackTracking:serializedUnits.sealedPackTracking,sellingUnits:serializedUnits.sellingUnits,quantityRules:serializedUnits.quantityRules,unitSettings:serializedUnits.unitSettings,
      ...(pricingChanged||!row._id?{pricingMode:'selling',price:paise(effectiveSelling),mrp:paise(effectiveMrp),offerTitle:pricing.offerTitle,offerStart:pricing.offerStart,offerEnd:pricing.offerEnd,inOffer:!!pricing.inOffer}:{price:row.price,mrp:row.mrp,discount:row.discount,pricingMode:row.pricingMode,offerTitle:row.offerTitle,offerStart:row.offerStart,offerEnd:row.offerEnd,inOffer:!!row.inOffer}),
      netQuantity:netQuantity!==''&&Number(netQuantity)>0?(netUnit?Number(netQuantity):Number(netQuantity)):null,
      netUnit:netQuantity!==''&&Number(netQuantity)>0?(netUnit||'ml'):'',
      threshold:form.threshold === '' ? undefined : milli(form.threshold),featured:form.featured === 'on',newArrival };
    const variantStocks=!row._id?normalizedVariants.filter((v, idx)=>!v.archived&&Number(activeDraft[idx]?.openingQty)>0).map((v, idx)=>({variant:v.key,quantity:milli(activeDraft[idx].openingQty)})):[];
    const nonArchivedDraft = normalizedVariants.map((v, idx) => ({ v, raw: activeDraft[idx] })).filter(({ v }) => !v.archived);
    const migrateList = row._id && migrateParent
      ? nonArchivedDraft.filter(({ raw }) => Number(raw?.openingQty) > 0).map(({ v, raw }) => ({ variant: v.key, quantity: milli(raw.openingQty) }))
      : [];
    const editedVariantStocks=row._id && !migrateParent
      ? nonArchivedDraft.filter(({ raw })=>raw?.openingQty!==''&&raw?.openingQty!==undefined&&Number(raw.openingQty)>=0).map(({ v, raw })=>({variant:v.key,quantity:milli(raw.openingQty)}))
      : [];
    if (migrateParent && row._id) {
      const sumAlloc = migrateList.reduce((s, e) => s + e.quantity, 0);
      if (!sumAlloc || sumAlloc > (row.stock?.base || 0)) {
        throw new Error('Allocated variant stock must be positive and cannot exceed existing unallocated stock.');
      }
    }
    const hasOpening=!row._id&&(Number(initial)>0||serializedUnits.openingPacks.length>0||variantStocks.length>0);
    const saved=await action(() => send('/admin/products'+(row._id ? '/'+row._id : ''),row._id ? { ...body, ...(migrateList.length ? { migrateParentStock: migrateList } : editedVariantStocks.length ? { variantStocks: editedVariantStocks } : {}) } : { ...body,...(hasOpening && { opening:{ quantity:Number(initial)>0?milli(initial):0,...(serializedUnits.openingPacks.length&&{packs:serializedUnits.openingPacks}),...(variantStocks.length&&{variantStocks}),batch,manufacturedAt:manufacturedAt || undefined,expiresAt:expiresAt || undefined } }) },row._id ? 'PUT' : 'POST'),'');
    message(row._id?'Product saved':'Product created · SKU '+saved.sku);
  }}>
    <div className={compact ? 'adm-form-jump' : 'hidden'} role="navigation" aria-label="Jump to product section">
      {[['pf-photos','Photos'],['pf-info','Details'],['pf-pricing','Price & Stock'],['pf-variants','Variants'],['pf-batch','Batch & More']].map(([targetId,label])=>(
        <button key={targetId} type="button" className="adm-chip" onClick={()=>{
          if (targetId === 'pf-variants') { setConfigExpanded(true); }
          const el = document.getElementById(targetId);
          if (el?.tagName === 'DETAILS') el.open = true;
          requestAnimationFrame(()=>el?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
        }}>{label}</button>
      ))}
    </div>
    <FormSection id="pf-photos" icon={Camera} module="products" title={row._id ? 'Product photos' : 'Photos and Smart AutoFill'} expanded>
      {!row._id ? (
        <ProductAutoFill images={images} onImages={handleImagesChange} categories={categories}
          values={{...details,description,category,subcategory,mrp:pricing.mrp}} apply={applySuggestion} captureBarcode={captureBarcode} onOpenExisting={onOpenExisting}/>
      ) : (
        <PhotoInput images={images} onChange={handleImagesChange} multiple/>
      )}
    </FormSection>
    <FormSection id="pf-info" icon={Package} module="products" title="Product information" expanded>
    {!row._id&&!details.name.trim()&&<p className="text-xs font-semibold text-accent">Enter the full product name to look up brand details and specifications.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Product name" hint={researchHint}>
        {row._id?<input placeholder="Aloe Vera Face Wash" required name="name" value={details.name} onChange={event=>changeDetail('name',event.target.value,false)}/>
          :<ProductNameInput placeholder="Aloe Vera Face Wash" required name="name" value={details.name}
            onChange={event=>changeDetail('name',event.target.value,false)} canFetch={research.canFetch} finding={research.finding} fetchDetails={research.fetchDetails}/>}
      </Field>
      <div><Field placeholder="जैसे एलोवेरा फेस वॉश" label="Hindi name" name="nameHi" value={nameHi} onChange={onHindiChange}/>{translating&&<small className="text-xs text-muted">Translating to Hindi…</small>}</div>
    {!row._id&&(autoFilledNotice||nameHints?.unit||nameHints?.tax)&&(
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-soft px-3 py-2 text-xs sm:col-span-2" role="status">
        {autoFilledNotice&&<span className="font-semibold text-accent">{autoFilledNotice}</span>}
        {nameHints?.unit&&nameHints.unit!==baseUnit&&(
          <button type="button" className="secondary min-h-7 px-2.5 py-0.5 text-xs" onClick={()=>setBaseUnit(nameHints.unit)}>
            Suggest unit: {nameHints.unit}
          </button>
        )}
      </div>
    )}
    <SkuField isNew={!row._id} existingSku={row.sku} previewQuery={skuQuery}/><div><Field placeholder="8901234567890" label="Barcode" name="barcode" value={details.barcode} onChange={event=>{setDetectedBarcode('');changeDetail('barcode',event.target.value);}}/>{detectedBarcode&&details.barcode===detectedBarcode&&<small className="text-accent">Scanned from image · Review</small>}</div>
    <Field label="Category"><Select name="category" required value={category} onChange={event=>{editedRef.current.category=true;setCategory(event.target.value);setSubcategory('');}}><option value="">Choose…</option>{categories.filter(item => !item.parent).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</Select></Field>
    <Field label="Subcategory"><Select name="subcategory" value={subcategory} onChange={event=>setSubcategory(event.target.value)}><option value="">None</option>{categories.filter(item => item.parent === category).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</Select></Field>
    <Field placeholder="Lakmé" label="Brand" name="brand" value={details.brand} onChange={event=>changeDetail('brand',event.target.value)}/><Field label="Selling unit"><Select name="unit" value={baseUnit} onChange={event=>setBaseUnit(event.target.value)}>{ALL_UNITS.map(unit => <option key={unit} value={unit}>{{kilogram:'kilogram (kg)',gram:'gram (g)',litre:'litre (L)',millilitre:'millilitre (ml)'}[unit]||unit}</option>)}{!ALL_UNITS.includes(baseUnit)&&<option value={baseUnit}>{baseUnit}</option>}</Select></Field>
    <div className="grid gap-1.5 sm:col-span-2">
      <div className="grid gap-2 sm:grid-cols-[1fr_0.9fr]">
        <Field label="Pack / Net quantity (ml, kg, g, L)" type="number" min="0" step="any" placeholder="100, 400, 500, 1" value={netQuantity} onChange={event=>{
          const v = event.target.value;
          setNetQuantity(v);
          if (v !== '' && !netUnit) setNetUnit('ml');
        }}/>
        <Field label="Size unit">
          <Select value={netUnit} onChange={event=>setNetUnit(event.target.value)}>
            <option value="">None / Standard</option>
            <option value="ml">ml (Millilitre)</option>
            <option value="L">L (Litre)</option>
            <option value="g">g (Gram)</option>
            <option value="kg">kg (Kilogram)</option>
            <option value="pcs">pcs (Pieces in pack)</option>
          </Select>
        </Field>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[[100,'ml'],[200,'ml'],[400,'ml'],[500,'ml'],[1,'L'],[50,'g'],[100,'g'],[250,'g'],[500,'g'],[1,'kg'],[5,'kg']].map(([val,u]) => {
          const active = Number(netQuantity) === val && netUnit === u;
          return <button key={val+u} type="button" onClick={()=>{setNetQuantity(String(val));setNetUnit(u);}}
            className={'rounded-full border px-2 py-0.5 text-[11px] font-semibold transition-colors ' + (active ? 'border-accent bg-tint text-accent' : 'border-line bg-soft text-muted hover:border-accent hover:text-ink')}>
            {val} {u}
          </button>;
        })}
        {(netQuantity || netUnit) && <button type="button" onClick={()=>{setNetQuantity('');setNetUnit('');}} className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold text-muted hover:text-ink">Clear size</button>}
      </div>
    </div>
    <Field label="Status"><Select name="status" value={productStatus} onChange={event=>{
      const next=event.target.value;
      if (row.status==='active'&&next!=='active'&&!window.confirm(`Hide ${row.name} from the storefront and POS when you save?`)) return;
      setProductStatus(next);
    }}><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></Select></Field>
    <div className="flex flex-wrap items-end gap-2">
      <button
        type="button"
        aria-pressed={newArrival}
        onClick={() => setNewArrival(v => !v)}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${newArrival ? 'border-accent bg-tint text-accent' : 'border-line bg-card text-muted hover:border-accent hover:text-ink'}`}
      >
        <Sparkles size={14} />
        <span>{newArrival ? 'New arrival added' : 'Add New arrival'}</span>
      </button>
    </div></div>
    <Field label="Description"><textarea placeholder="Key ingredients and pack size from the product label" name="description" value={description}
      onChange={event=>{research.clearLookup();changeDetail('description',event.target.value);}}/></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field placeholder="face wash, daily care" label="Tags, separated by commas" name="tags" value={details.tags} onChange={event=>changeDetail('tags',event.target.value)}/>
      <Field placeholder="cleanser, aloe, फेस वॉश" label="Search keywords, separated by commas" name="searchKeywords" value={details.searchKeywords} onChange={event=>changeDetail('searchKeywords',event.target.value)}/>
    </div>
    </FormSection>
    <FormSection id="pf-pricing" icon={IndianRupee} module="pos" title="Basic pricing & stock" expanded>
      {!row._id&&details.name.trim()&&pricing.selling===''&&<p className="text-xs font-semibold text-accent">↓ Enter Original MRP & Selling price (or discount %) right here next.</p>}
      <div className="grid gap-3 sm:grid-cols-2"><Field placeholder={row.quantity ? "Recorded when stock was received" : "80.50"} label="Purchase / opening unit cost" type="number" step=".01" min="0" readOnly={!!row.quantity} value={purchaseInput} onChange={event=>setPurchaseInput(event.target.value)}/>{number('tax','GST %',moneyNumber,'.01',{max:100,placeholder:'5'})}</div>
      <ProductPricing {...{images,currency}} value={pricing} onChange={changePricing}/>
      {variantsEnabled && variants.some(v => !v.archived) ? (
        <p className="rounded-xl border border-line bg-soft px-3 py-2 text-xs font-semibold text-ink">
          {row._id ? 'Default total stock from variants' : 'Opening stock calculated from variants'}: {Number(totalVariantOpening.toFixed(3))} {baseUnit}{totalVariantOpening === 1 ? '' : 's'}
        </p>
      ) : !row._id ? (
        <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2">
          <Field placeholder="10" label={`Opening stock (${baseUnit})`} name="initial" type="number" min="0" step=".001" value={openingLoose} onChange={event=>setOpeningLoose(event.target.value)}/>
          <Field placeholder="5" label="Low-stock alert threshold" name="threshold" type="number" min="0" step=".001" defaultValue={row.threshold === undefined ? undefined : qty(row.threshold)}/>
        </div>
      ) : null}
    </FormSection>
    <div id="pf-variants">
    <UnifiedProductConfiguration
      isEdit={Boolean(row._id)}
      currency={currency}
      parentSku={row._id ? row.sku : skuQuery.data?.sku}
      parentPrice={pricing.selling}
      parentMrp={pricing.mrp}
      parentImages={images}
      parentBaseStock={row.stock?.base || 0}
      threshold={row.threshold ?? 5000}
      baseUnit={baseUnit}
      baseSizeLabel={Number(netQuantity) > 0 ? `${netQuantity} ${netUnit || 'ml'} (base size)` : 'Base size'}
      onBaseUnitChange={setBaseUnit}
      singlePurchaseCost={purchaseInput}
      openingLoose={openingLoose}
      details={details}
      shadeTypeHints={shadeTypeHints}
      variantsEnabled={variantsEnabled}
      onVariantsEnabled={next => handleToggleVariants(next)}
      variantType={variantType}
      onVariantType={setVariantType}
      sameVariantPrice={sameVariantPrice}
      onSameVariantPrice={setSameVariantPrice}
      variantSpecificUnits={variantSpecificUnits}
      onVariantSpecificUnits={setVariantSpecificUnits}
      variantAttributes={variantAttributes}
      onVariantAttributes={setVariantAttributes}
      variantSelectionRequired={variantSelectionRequired}
      onVariantSelectionRequired={setVariantSelectionRequired}
      variants={variants}
      onVariants={setVariants}
      unitConfig={unitConfig}
      onUnitConfig={setUnitConfig}
      migrateParent={migrateParent}
      onMigrateParent={setMigrateParent}
      savedKeys={savedKeys}
      expandedMain={configExpanded}
      onExpandedMain={setConfigExpanded}
      openSections={openSubsections}
      onToggleSection={(key, open) => setOpenSubsections(prev => ({ ...prev, [key]: open }))}
      onOpenSection={openConfigSection}
    />
    </div>
    <FormSection id="pf-batch" icon={Truck} module="inventory" title="Supplier, batch & stock settings" expanded={false}>
    <div className="grid gap-3 sm:grid-cols-2">{row._id || (variantsEnabled && variants.some(v => !v.archived)) ? number('threshold','Low-stock threshold',qty,'.001',{placeholder:'5'}) : null}
    <Field label="Supplier"><Select name="supplier" defaultValue={row.supplier || ''}><option value="">No supplier selected</option>{suppliers.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</Select></Field></div>
    {!row._id && (
      <div className="grid gap-3 sm:grid-cols-3"><Field placeholder="BATCH-001" label="Batch number (optional)" name="batch"/><Field hint="10 Nov 2026" label="Manufacturing date" name="manufacturedAt" type="date"/><Field hint="10 Nov 2027" label="Expiry date" name="expiresAt" type="date"/></div>
    )}
    </FormSection>
    <FormSection id="pf-advanced" icon={SlidersHorizontal} module="settings" title="Advanced settings">
    <label><input type="checkbox" name="featured" defaultChecked={row.featured}/> Featured on kiosk</label>
    {row._id&&<Link className="text-button justify-self-start" to={'/admin/generation?product='+row._id}>Manage generated 3D previews</Link>}
    <ModelInput path={modelPath} onChange={path=>{setModelPath(path);setIllustrative(false);}}/>
    {modelPath && <label><input type="checkbox" checked={illustrative} onChange={event=>setIllustrative(event.target.checked)}/> Label as an illustrative model</label>}
    <h3>360° photo sequence</h3><p className="text-sm text-muted">Upload ordered photos that show successive angles. Put the first angle at the top of the list.</p><PhotoInput images={spinImages} onChange={setSpinImages} multiple limit={36}/>
    </FormSection>
  </ModalForm>;
}
