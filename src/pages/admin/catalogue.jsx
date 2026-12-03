import { Link,useSearchParams } from 'react-router-dom';
import { useCallback,useEffect,useRef,useState } from 'react';
import { Boxes,Download,Ellipsis,Eye,Pencil,Plus,Search,SlidersHorizontal,Trash2,Upload } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { imageFor,milli,moneyNumber,paise,parameters,price,qty,send } from "../../services/api.js";
import { message } from "../../store/kiosk.js";
import { Dialog,Field,Pager,useAction,useAdmin } from "../../components/ui/index.jsx";
import { Data,FormSection,ModalForm,Page,Panel,PhotoInput,Table,status,useCompactAdmin } from "../../components/admin/shared.jsx";

import { priceLine } from '../../../Shared/pricing.mjs';
import { ProductPricing,initialProductPricing } from '../../components/admin/product-pricing.jsx';
import { ProductAutoFill } from '../../components/admin/product-autofill.jsx';
import { ModelInput } from '../../components/admin/model-input.jsx';
import { loadProductPages } from '../../services/product-pages.js';
import { StockForm } from './inventory.jsx';

const units = ['piece','packet','kilogram','gram','litre','millilitre','box','dozen'];
const icons = ['jewellery','plastic','grocery','kitchen','cleaning','personal','daily','misc'];
const rates = value => Math.round(Number(value) * 100);
export function Categories() {
  const query = useAdmin('categories','/admin/categories');
  const [edit,setEdit] = useState(null);
  const [archive,setArchive]=useState(null);
  const action=useAction();
  return <Page title="Categories" description="Organize the kiosk with categories and subcategories." actions={<button className="primary" onClick={() => setEdit({})}><Plus size={18}/> New category</button>}>
    <Panel title="Catalogue structure"><Data query={query}>{rows => <Table rows={rows} columns={[['Category',row => <div className="table-product"><img src={row.image || '/media/' + row.icon + '.svg'} alt=""/><strong>{row.name}</strong></div>],['Hindi name','nameHi'],['Parent',row => rows.find(item => item._id === row.parent)?.name || 'Top level'],['Order','sort'],['Status',row => status(row.active ? 'active' : 'inactive')],['',row => <div className="flex flex-wrap gap-2"><button className="secondary" onClick={() => setEdit(row)}>Edit</button>{row.active&&<button className="text-button danger" onClick={()=>setArchive(row)}>Archive</button>}</div>]]}/>}</Data></Panel>
    {edit && <CategoryForm row={edit} categories={query.data || []} onClose={() => setEdit(null)}/>}
    {archive && <ModalForm title="Archive category" onClose={()=>setArchive(null)} button="Archive category" onSubmit={()=>action(()=>send('/admin/categories/'+archive._id,{},'DELETE'),'Category archived')}>
      <p className="text-sm text-muted">Hide {archive.name} and its catalogue listings from the kiosk. You can reactivate it in the category editor.</p>
    </ModalForm>}
  </Page>;
}
function CategoryForm({ row,categories,onClose }) {
  const action = useAction();
  const [images,setImages] = useState(row.image ? [row.image] : []);
  return <ModalForm title={row._id ? 'Edit category' : 'New category'} onClose={onClose} onSubmit={values => action(() => send('/admin/categories'+(row._id ? '/'+row._id : ''),{
    ...values,slug:values.slug || values.name.toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),
    image:images[0] || '',parent:values.parent || null,sort:Number(values.sort),active:values.active === 'on',
  },row._id ? 'PUT' : 'POST'))}>
    <div className="grid gap-3 sm:grid-cols-2"><Field label="English name" name="name" defaultValue={row.name} required/><Field label="Hindi name" name="nameHi" defaultValue={row.nameHi}/>
    <Field label="Slug (generated if empty)" name="slug" defaultValue={row.slug} pattern="[a-z0-9]+(-[a-z0-9]+)*"/>
    <Field label="Parent category"><select name="parent" defaultValue={row.parent || ''}><option value="">Top level</option>{categories.filter(category => !category.parent && category._id !== row._id).map(category => <option key={category._id} value={category._id}>{category.name}</option>)}</select></Field>
    <Field label="Category icon"><select name="icon" defaultValue={row.icon || 'daily'}>{icons.map(icon => <option key={icon}>{icon}</option>)}</select></Field>
    <Field label="Sort order" name="sort" type="number" min="0" defaultValue={row.sort || 0}/></div>
    <Field label="Description"><textarea name="description" defaultValue={row.description}/></Field>
    <PhotoInput images={images} onChange={setImages}/><label><input type="checkbox" name="active" defaultChecked={row.active ?? true}/> Active on kiosk</label>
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
  const [picked,setPicked] = useState([]);
  const [bulk,setBulk] = useState('archived');
  const categories = useAdmin('categories','/admin/categories');
  const suppliers = useAdmin('suppliers','/admin/suppliers');
  const selectedCategory=categories.data?.find(row=>row._id===category);
  const filters={q:searchTerm,category:selectedCategory?.parent||category};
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
  const change = id => setPicked(values => values.includes(id) ? values.filter(value => value !== id) : [...values,id].slice(0,100));
  const selectAll=rows=><input aria-label="Select products on this page" type="checkbox" checked={!!rows.length && rows.every(row => picked.includes(row._id))} onChange={event => {
    const ids=rows.map(row=>row._id);
    setPicked(event.target.checked?[...new Set([...picked,...ids])].slice(0,100):picked.filter(id=>!ids.includes(id)));
  }}/>;
  const categoryName=row=>categories.data?.find(item=>item._id===row.category)?.name||'—';
  const priceOf=row=>price(priceLine(row)?.sellingPrice??row.price,store.currency);
  const listedPrice=row=><div><strong>{priceOf(row)}</strong>{row.mrp>(priceLine(row)?.sellingPrice??row.price)&&<small className="block text-muted">MRP <del>{price(row.mrp,store.currency)}</del></small>}</div>;
  const productActions=row=><>
    <button className="secondary" aria-label="Edit" title="Edit product" onClick={()=>setEdit(row)}><Pencil size={16}/><span className="admin-action-label">Edit</span></button>
    {pages.includes('inventory')&&<button className="secondary" aria-label="Update stock" title="Update stock" onClick={()=>setMovement(row)}><Boxes size={16}/><span className="admin-action-label">Update stock</span></button>}
    <details className="admin-product-more"><summary className="secondary" aria-label="More actions" title="More actions"><Ellipsis size={19}/></summary>
      <div className="admin-product-menu">
        <button className="text-button" onClick={()=>setPreview(row)}><Eye size={16}/>View product</button>
        {row.status!=='archived'&&<button className="text-button danger" onClick={()=>setArchive(row)}><Trash2 size={16}/>Archive product</button>}
        {pages.includes('generation')&&<Link className="text-button" to={'/admin/generation?product='+row._id}><Boxes size={16}/>3D previews</Link>}
        {compact&&<label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={picked.includes(row._id)} onChange={()=>change(row._id)}/>Select for bulk edit</label>}
      </div>
    </details>
  </>;
  const editor=edit||linked.data||(shortcut==='add'?{}:null);
  return <Page title="Products" actions={<div className="admin-catalogue-toolbar">
    <span className="text-sm text-muted" aria-live="polite">{query.data&&`${query.data.total} products`}</span>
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
    <button className="primary" onClick={() => setEdit({})}><Plus size={18}/> Add product</button>
    <details className="admin-catalogue-mobile admin-product-more">
      <summary className="secondary" aria-label="Catalogue actions" title="Catalogue actions"><Ellipsis size={19}/></summary>
      <div className="admin-product-menu"><a className="text-button" href="/api/admin/products.csv"><Download size={16}/>Export CSV</a>
        <button className="text-button" onClick={event=>{event.currentTarget.closest('details').open=false;importer.current.click();}}><Upload size={16}/>Import CSV</button></div>
    </details>
  </div>}>
    <Panel title="Product catalogue">
      <div className="admin-management-filters">
        <div className="search small-search"><Search size={17}/><input ref={searchInput} aria-label="Search products" placeholder="Name, SKU or barcode" value={search} onChange={event=>setSearch(event.target.value)}/></div>
        <div className="admin-filter-fields"><SlidersHorizontal size={17}/>
          <select aria-label="Category filter" value={category} onChange={event=>{setCategory(event.target.value);setPage(1);}}><option value="">All categories</option>
            {categories.data?.map(row=><option key={row._id} value={row._id}>{row.parent?(categories.data.find(group=>group._id===row.parent)?.name||'')+' / ':''}{row.name}</option>)}
          </select>
          <select aria-label="Stock filter" value={stock} onChange={event=>{setStock(event.target.value);setPage(1);}}><option value="">All stock</option>
            {Object.entries(stockLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>
      <div className="admin-catalogue-tools">
        {[['categories','Categories',SlidersHorizontal],['inventory','Inventory',Boxes],['generation','3D management',Eye]].filter(([route])=>pages.includes(route)).map(([route,label,Icon])=>
          <Link key={route} aria-label={label} title={label} className="text-button" to={'/admin/'+route}><Icon size={17}/><span className="admin-action-label">{label}</span></Link>)}
      </div>
      {picked.length > 0 && <div className="flex flex-wrap items-center gap-2.5 bulk-tools"><strong>{picked.length} selected</strong><select value={bulk} onChange={event => setBulk(event.target.value)} aria-label="Bulk product status"><option value="archived">Archive</option><option value="draft">Set draft</option><option value="active">Activate</option></select><button className="secondary" onClick={() => action(() => send('/admin/products/bulk',{ ids:picked,status:bulk })).then(() => setPicked([])).catch(() => {})}>Apply status</button><button className="text-button" onClick={() => setPicked([])}>Clear selection</button></div>}
      <Data query={query}>{data => <>{(!compact||!data.items.length)?<Table rows={data.items} empty="No products found" stackOnPhone={false} columns={[[selectAll(data.items),row => <input type="checkbox" aria-label={'Select ' + row.name} checked={picked.includes(row._id)} onChange={() => change(row._id)}/>],
      ['Product',row => <div className="table-product"><img src={imageFor(row,categories.data)} alt=""/><div><strong>{row.name}</strong><small>{row.sku}</small></div></div>],
      ['Category',categoryName],['Selling price',listedPrice],['Stock',row => <div className="admin-stock-copy"><span>{qty(row.available)} {row.unit}</span><small className="admin-stock" data-stock={stockOf(row)}>{stockLabels[stockOf(row)]}</small></div>],['Status',row => status(row.status)],['',row => <div className="admin-record-actions">{productActions(row)}</div>]]}/>:
      <div className="grid gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm text-muted">{selectAll(data.items)}Select all on this page</label>
        <ul className="admin-card-list admin-product-cards">{data.items.map(row=>{
          const stock=stockOf(row);
          return <li className="admin-record" key={row._id}>
            <div className="admin-product-summary"><img src={imageFor(row,categories.data)} alt="" loading="lazy"/><div><strong>{row.name}</strong><small>{categoryName(row)}</small></div></div>
            <div className="admin-record-summary mt-2">{listedPrice(row)}<span className="admin-stock" data-stock={stock}>{stockLabels[stock]}</span><small>{qty(row.available)} {row.unit} available</small></div>
            <div className="admin-record-actions">{productActions(row)}</div>
            {row.status!=='active'&&<small>SKU {row.sku} · {row.status}</small>}
          </li>;
        })}</ul>
      </div>}
      <Pager page={page} pages={Math.ceil(data.total/30)} onPage={setPage}/></>}</Data>
    </Panel>
    {product&&linked.isError&&<p role="alert" className="form-error">Product could not be opened. <button className="text-button" onClick={closeEditor}>Dismiss</button></p>}
    {editor && <ProductForm key={editor._id||'new'} row={editor} currency={store.currency} categories={categories.data || []} suppliers={suppliers.data || []} onClose={closeEditor} onOpenExisting={setEdit}/>}
    {movement&&<StockForm initial={movement._id} initialRecord={movement} onClose={()=>setMovement(null)}/>}
    {preview&&<Dialog wide fixedHeader className="admin-sheet" title={preview.name} onClose={()=>setPreview(null)}>
      <div className="grid gap-3"><img className="h-40 max-w-full justify-self-center rounded-xl bg-soft object-contain" src={imageFor(preview,categories.data)} alt={preview.name}/>
        <div className="admin-record-summary"><span>{categoryName(preview)}</span>{listedPrice(preview)}<span>{qty(preview.available)} {preview.unit} available</span><small className="text-muted">{preview.sku}</small></div>
        {preview.description&&<p className="text-sm text-muted">{preview.description}</p>}
      </div>
    </Dialog>}
    {archive&&<ModalForm title="Archive product" button="Archive product" onClose={()=>setArchive(null)}
      onSubmit={()=>action(()=>send('/admin/products/'+archive._id,undefined,'DELETE'),'Product archived')}>
      <p>Archive <strong>{archive.name}</strong>? This removes it from the storefront and new bills. Existing invoices retain the product details.</p>
    </ModalForm>}
  </Page>;
}
function ProductForm({ row,currency,categories,suppliers,onClose,onOpenExisting }) {
  const action = useAction();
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
  const [variants,setVariants] = useState(row.variants || []);
  const [pricing,setPricing]=useState(()=>initialProductPricing(row));
  const [pricingChanged,setPricingChanged]=useState(false);
  const changePricing=value=>{setPricing(value);setPricingChanged(true);};
  const changeDetail=(key,value)=>setDetails(current=>({...current,[key]:value}));
  const captureBarcode=useCallback(value=>{
    setDetectedBarcode(value);
    setDetails(current=>current.barcode.trim()?current:{...current,barcode:value});
  },[]);
  const applySuggestion=(field,value)=>{
    if(field==='category'&&!category)setCategory(value);
    else if(field==='subcategory'&&!subcategory&&categories.some(row=>row._id===value&&row.parent===category))setSubcategory(value);
    else if(field==='mrp'&&pricing.mrp==='')changePricing({...pricing,mrp:value});
    else if(Object.hasOwn(details,field)&&!details[field].trim())changeDetail(field,value);
  };
  const number = (key,label,convert = moneyNumber,step = '.01',extra = {}) => <Field label={label} name={key} type="number" step={step} min="0" defaultValue={row[key] === undefined ? undefined : convert(row[key])} {...extra}/>;
  const change = (index,patch) => setVariants(values => values.map((item,i) => i === index ? { ...item,...patch } : item));
  return <ModalForm wide compact title={row._id ? 'Edit product' : 'Add product'} onClose={onClose} onSubmit={async values => {
    if(pricing.selling==='')throw new Error('Enter a selling price or calculate one from the discount.');
    const { initial,batch,manufacturedAt,expiresAt,tags,searchKeywords,...form } = values;
    const terms=value=>[...new Set(value.split(',').map(item=>item.trim()).filter(Boolean))];
    const body = { ...form,category,tags:terms(tags),searchKeywords:terms(searchKeywords),subcategory:form.subcategory || null,supplier:form.supplier || null,images,spinImages,modelPath,modelIllustrative:!!modelPath && illustrative,variants:variants.map(item => ({ ...item,price:item.price === '' || item.price === undefined ? undefined : Number(item.price) })),tax:rates(form.tax),purchasePrice:paise(form.purchasePrice),
      ...(pricingChanged||!row._id?{pricingMode:'selling',price:paise(pricing.selling),mrp:paise(pricing.mrp),offerTitle:pricing.offerTitle,offerStart:pricing.offerStart,offerEnd:pricing.offerEnd}:{price:row.price,mrp:row.mrp,discount:row.discount,pricingMode:row.pricingMode,offerTitle:row.offerTitle,offerStart:row.offerStart,offerEnd:row.offerEnd}),
      threshold:form.threshold === '' ? undefined : milli(form.threshold),featured:form.featured === 'on' };
    await action(() => send('/admin/products'+(row._id ? '/'+row._id : ''),row._id ? body : { ...body,...(Number(initial) > 0 && { opening:{ quantity:milli(initial),batch,manufacturedAt:manufacturedAt || undefined,expiresAt:expiresAt || undefined } }) },row._id ? 'PUT' : 'POST'),'Product saved');
  }}>
    {!row._id&&<FormSection title="Photos and Smart AutoFill" expanded>
      <ProductAutoFill images={images} onImages={setImages} categories={categories}
        values={{...details,category,subcategory,mrp:pricing.mrp}} apply={applySuggestion} captureBarcode={captureBarcode} onOpenExisting={onOpenExisting}/>
    </FormSection>}
    <FormSection title="Product information" expanded>
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Product name" required name="name" value={details.name} onChange={event=>changeDetail('name',event.target.value)}/><Field label="Hindi name" name="nameHi" defaultValue={row.nameHi}/>
    <Field label="SKU" required name="sku" defaultValue={row.sku}/><div><Field label="Barcode" name="barcode" value={details.barcode} onChange={event=>{setDetectedBarcode('');changeDetail('barcode',event.target.value);}}/>{detectedBarcode&&details.barcode===detectedBarcode&&<small className="text-accent">Scanned from image · Review</small>}</div>
    <Field label="Category"><select name="category" required value={category} onChange={event=>{setCategory(event.target.value);setSubcategory('');}}><option value="">Choose…</option>{categories.filter(item => !item.parent).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></Field>
    <Field label="Subcategory"><select name="subcategory" value={subcategory} onChange={event=>setSubcategory(event.target.value)}><option value="">None</option>{categories.filter(item => item.parent === category).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></Field>
    <Field label="Brand" name="brand" value={details.brand} onChange={event=>changeDetail('brand',event.target.value)}/><Field label="Unit"><select name="unit" defaultValue={row.unit || 'piece'}>{units.map(unit => <option key={unit}>{unit}</option>)}</select></Field>
    <Field label="Status"><select name="status" defaultValue={row.status || 'active'}><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select></Field></div>
    <Field label="Description"><textarea name="description" value={details.description} onChange={event=>changeDetail('description',event.target.value)}/></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Tags, separated by commas" name="tags" value={details.tags} onChange={event=>changeDetail('tags',event.target.value)}/>
      <Field label="Search keywords, separated by commas" name="searchKeywords" value={details.searchKeywords} onChange={event=>changeDetail('searchKeywords',event.target.value)}/>
    </div>
    </FormSection>
    <FormSection title="Pricing" expanded>
      <div className="grid gap-3 sm:grid-cols-2">{number('purchasePrice','Purchase / opening unit cost',moneyNumber,'.01',{readOnly:!!row.quantity})}{number('tax','GST %',moneyNumber,'.01',{max:100})}</div>
      <ProductPricing {...{images,currency}} value={pricing} onChange={changePricing}/>
    </FormSection>
    <FormSection title="Stock" expanded={!row._id}>
    <div className="grid gap-3 sm:grid-cols-2">{number('threshold','Low-stock threshold',qty,'.001')}
    <Field label="Supplier"><select name="supplier" defaultValue={row.supplier || ''}><option value="">None</option>{suppliers.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></Field></div>
    {!row._id && <><h3>Opening batch (optional)</h3><div className="grid gap-3 sm:grid-cols-2"><Field label="Quantity" name="initial" type="number" min="0" step=".001"/><Field label="Batch number" name="batch"/><Field label="Manufacturing date" name="manufacturedAt" type="date"/><Field label="Expiry date" name="expiresAt" type="date"/></div></>}
    </FormSection>
    {row._id&&<FormSection title="Product images" expanded><PhotoInput images={images} onChange={setImages} multiple/></FormSection>}
    <FormSection title="Advanced settings">
    <label><input type="checkbox" name="featured" defaultChecked={row.featured}/> Featured on kiosk</label>
    {row._id&&<Link className="text-button justify-self-start" to={'/admin/generation?product='+row._id}>Manage generated 3D previews</Link>}
    <ModelInput path={modelPath} onChange={path=>{setModelPath(path);setIllustrative(false);}}/>
    {modelPath && <label><input type="checkbox" checked={illustrative} onChange={event=>setIllustrative(event.target.checked)}/> Label as an illustrative model</label>}
    <h3>360° photo sequence</h3><p className="text-sm text-muted">Upload ordered photos that show successive angles. Put the first angle at the top of the list.</p><PhotoInput images={spinImages} onChange={setSpinImages} multiple limit={36}/>
    <div className="flex flex-wrap items-center justify-between gap-2.5"><h3>Variants</h3><button type="button" className="secondary" onClick={() => setVariants([...variants,{ key:'',name:'',barcode:'',price:'' }])}><Plus size={17}/> Add variant</button></div>
    {variants.map((item,index) => <div className="variant-row" key={index}><Field label="Key" required value={item.key} onChange={event => change(index,{key:event.target.value})}/><Field label="Name" required value={item.name} onChange={event => change(index,{name:event.target.value})}/><Field label="Barcode" value={item.barcode || ''} onChange={event => change(index,{barcode:event.target.value})}/><Field label="Price" type="number" step=".01" min="0" value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)} onChange={event => change(index,{price:event.target.value === '' ? '' : paise(event.target.value)})}/><button className="text-button danger" type="button" onClick={() => setVariants(variants.filter((_,i) => i !== index))}>Remove</button></div>)}
    </FormSection>
  </ModalForm>;
}
