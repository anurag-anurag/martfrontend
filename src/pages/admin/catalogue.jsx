import { Link,useSearchParams } from 'react-router-dom';
import { useRef,useState } from 'react';
import { Download,Plus,Search,Upload } from 'lucide-react';
import { imageFor,milli,moneyNumber,paise,parameters,price,qty,send } from "../../services/api.js";
import { message } from "../../store/kiosk.js";
import { Field,Pager,useAction,useAdmin } from "../../components/ui/index.jsx";
import { Data,ModalForm,Page,Panel,PhotoInput,Table,status } from "../../components/admin/shared.jsx";

import { priceLine } from '../../../Shared/pricing.mjs';
import { ProductPricing } from '../../components/admin/product-pricing.jsx';
import { ModelInput } from '../../components/admin/model-input.jsx';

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
export function Catalogue({ store }) {
  const [params,setParams]=useSearchParams();
  const product=params.get('product');
  const linked=useAdmin('linked-product','/admin/products/item/'+product,!!product);
  const closeEditor=()=>{setEdit(null);if(product)setParams({});};
  const [search,setSearch] = useState('');
  const [page,setPage] = useState(1);
  const [edit,setEdit] = useState(null);
  const [picked,setPicked] = useState([]);
  const [bulk,setBulk] = useState('archived');
  const categories = useAdmin('categories','/admin/categories');
  const suppliers = useAdmin('suppliers','/admin/suppliers');
  const query = useAdmin('products','/admin/products?' + parameters({ q:search,page,limit:30 }));
  const importer = useRef(null);
  const action = useAction();
  const change = id => setPicked(values => values.includes(id) ? values.filter(value => value !== id) : [...values,id].slice(0,100));
  return <Page title="Products" description="Manage your product catalogue, pricing, images and barcode identifiers." actions={<>
    <a className="secondary" href="/api/admin/products.csv"><Download size={17}/> CSV</a><input hidden type="file" ref={importer} accept=".csv,text/csv" onChange={async event => {
      const file = event.target.files?.[0];event.target.value = '';
      if (!file) return;
      if (file.size > 900000) return message('Choose a CSV under 900 KB.','error');
      try {await action(async () => send('/admin/products/import',{ csv:await file.text() }),'Products imported');} catch { /* Error is shown by the action. */ }
    }}/><button className="secondary" onClick={() => importer.current.click()}><Upload size={17}/> Import</button><button className="primary" onClick={() => setEdit({})}><Plus size={18}/> Add product</button></>}>
    <Panel title="Product catalogue" aside={<div className="search small-search"><Search size={17}/><input aria-label="Search products" placeholder="Name, SKU or barcode" value={search} onChange={event => {setSearch(event.target.value);setPage(1);}}/></div>}>
      {picked.length > 0 && <div className="flex flex-wrap items-center gap-2.5 bulk-tools"><strong>{picked.length} selected</strong><select value={bulk} onChange={event => setBulk(event.target.value)} aria-label="Bulk product status"><option value="archived">Archive</option><option value="draft">Set draft</option><option value="active">Activate</option></select><button className="secondary" onClick={() => action(() => send('/admin/products/bulk',{ ids:picked,status:bulk })).then(() => setPicked([])).catch(() => {})}>Apply status</button><button className="text-button" onClick={() => setPicked([])}>Clear selection</button></div>}
      <Data query={query}>{data => <><Table rows={data.items} columns={[[<input key="all" aria-label="Select products on this page" type="checkbox" checked={!!data.items.length && data.items.every(row => picked.includes(row._id))} onChange={event => {
        const ids = data.items.map(row => row._id);setPicked(event.target.checked ? [...new Set([...picked,...ids])].slice(0,100) : picked.filter(id => !ids.includes(id)));
      }}/>,row => <input type="checkbox" aria-label={'Select ' + row.name} checked={picked.includes(row._id)} onChange={() => change(row._id)}/>],
      ['Product',row => <div className="table-product"><img src={imageFor(row,categories.data)} alt=""/><div><strong>{row.name}</strong><small>{row.sku}</small></div></div>],
      ['Category',row => categories.data?.find(item => item._id === row.category)?.name || '—'],['Selling price',row => price(priceLine(row)?.sellingPrice??row.price,store.currency)],['Stock',row => qty(row.available)+' '+row.unit],['Status',row => status(row.status)],['',row => <button className="secondary" onClick={() => setEdit(row)}>Edit</button>]]}/>
      <Pager page={page} pages={Math.ceil(data.total/30)} onPage={setPage}/></>}</Data>
    </Panel>
    {product&&linked.isError&&<p role="alert" className="form-error">Product could not be opened. <button className="text-button" onClick={closeEditor}>Dismiss</button></p>}
    {(edit||linked.data) && <ProductForm key={(edit||linked.data)._id||'new'} row={edit||linked.data} currency={store.currency} categories={categories.data || []} suppliers={suppliers.data || []} onClose={closeEditor}/>}
  </Page>;
}
function ProductForm({ row,currency,categories,suppliers,onClose }) {
  const action = useAction();
  const [category,setCategory] = useState(row.category || '');
  const [images,setImages] = useState(row.images || []);
  const [spinImages,setSpinImages] = useState(row.spinImages || []);
  const [modelPath,setModelPath] = useState(row.modelPath || '');
  const [illustrative,setIllustrative] = useState(!!row.modelIllustrative);
  const [variants,setVariants] = useState(row.variants || []);
  const [pricing,setPricing]=useState(null);
  const number = (key,label,convert = moneyNumber,step = '.01',extra = {}) => <Field label={label} name={key} type="number" step={step} min="0" defaultValue={row[key] === undefined ? undefined : convert(row[key])} {...extra}/>;
  const change = (index,patch) => setVariants(values => values.map((item,i) => i === index ? { ...item,...patch } : item));
  return <ModalForm wide title={row._id ? 'Edit product' : 'Add product'} onClose={onClose} onSubmit={async values => {
    if(pricing?.selling==='')throw new Error('Enter a selling price or calculate one from the discount.');
    const { initial,batch,manufacturedAt,expiresAt,...form } = values;
    const body = { ...form,category,subcategory:form.subcategory || null,supplier:form.supplier || null,images,spinImages,modelPath,modelIllustrative:!!modelPath && illustrative,variants:variants.map(item => ({ ...item,price:item.price === '' || item.price === undefined ? undefined : Number(item.price) })),tax:rates(form.tax),purchasePrice:paise(form.purchasePrice),
      ...(pricing?{pricingMode:'selling',price:paise(pricing.selling),mrp:paise(pricing.mrp),offerTitle:pricing.offerTitle,offerStart:pricing.offerStart,offerEnd:pricing.offerEnd}:{price:row.price,mrp:row.mrp,discount:row.discount,pricingMode:row.pricingMode,offerTitle:row.offerTitle,offerStart:row.offerStart,offerEnd:row.offerEnd}),
      threshold:form.threshold === '' ? undefined : milli(form.threshold),featured:form.featured === 'on' };
    await action(() => send('/admin/products'+(row._id ? '/'+row._id : ''),row._id ? body : { ...body,...(Number(initial) > 0 && { opening:{ quantity:milli(initial),batch,manufacturedAt:manufacturedAt || undefined,expiresAt:expiresAt || undefined } }) },row._id ? 'PUT' : 'POST'),'Product saved');
  }}>
    {row._id&&<Link className="text-button justify-self-start" to={'/admin/generation?product='+row._id}>Manage generated 3D previews</Link>}
    <div className="grid gap-3 sm:grid-cols-2"><Field label="Product name" required name="name" defaultValue={row.name}/><Field label="Hindi name" name="nameHi" defaultValue={row.nameHi}/>
    <Field label="SKU" required name="sku" defaultValue={row.sku}/><Field label="Barcode" name="barcode" defaultValue={row.barcode}/>
    <Field label="Category"><select name="category" required value={category} onChange={event => setCategory(event.target.value)}><option value="">Choose…</option>{categories.filter(item => !item.parent).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></Field>
    <Field label="Subcategory"><select key={category} name="subcategory" defaultValue={row.category === category ? row.subcategory || '' : ''}><option value="">None</option>{categories.filter(item => item.parent === category).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></Field>
    <Field label="Brand" name="brand" defaultValue={row.brand}/><Field label="Unit"><select name="unit" defaultValue={row.unit || 'piece'}>{units.map(unit => <option key={unit}>{unit}</option>)}</select></Field>
    {number('purchasePrice','Purchase / opening unit cost',moneyNumber,'.01',{readOnly:!!row.quantity})}{number('tax','GST %',moneyNumber,'.01',{max:100})}{number('threshold','Low-stock threshold',qty,'.001')}
    <Field label="Supplier"><select name="supplier" defaultValue={row.supplier || ''}><option value="">None</option>{suppliers.map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></Field>
    <Field label="Status"><select name="status" defaultValue={row.status || 'active'}><option value="active">Active</option><option value="draft">Draft</option><option value="archived">Archived</option></select></Field></div>
    <ProductPricing {...{row,images,currency}} onChange={setPricing}/>
    {!row._id && <><h3>Opening batch (optional)</h3><div className="grid gap-3 sm:grid-cols-2"><Field label="Quantity" name="initial" type="number" min="0" step=".001"/><Field label="Batch number" name="batch"/><Field label="Manufacturing date" name="manufacturedAt" type="date"/><Field label="Expiry date" name="expiresAt" type="date"/></div></>}
    <Field label="Description"><textarea name="description" defaultValue={row.description}/></Field>
    <label><input type="checkbox" name="featured" defaultChecked={row.featured}/> Featured on kiosk</label>
    <h3>Product images</h3><PhotoInput images={images} onChange={setImages} multiple/>
    <ModelInput path={modelPath} onChange={path=>{setModelPath(path);setIllustrative(false);}}/>
    {modelPath && <label><input type="checkbox" checked={illustrative} onChange={event=>setIllustrative(event.target.checked)}/> Label as an illustrative model</label>}
    <h3>360° photo sequence</h3><p className="text-sm text-muted">Upload ordered photos that show successive angles. Put the first angle at the top of the list.</p><PhotoInput images={spinImages} onChange={setSpinImages} multiple limit={36}/>
    <div className="flex flex-wrap items-center justify-between gap-2.5"><h3>Variants</h3><button type="button" className="secondary" onClick={() => setVariants([...variants,{ key:'',name:'',barcode:'',price:'' }])}><Plus size={17}/> Add variant</button></div>
    {variants.map((item,index) => <div className="variant-row" key={index}><Field label="Key" required value={item.key} onChange={event => change(index,{key:event.target.value})}/><Field label="Name" required value={item.name} onChange={event => change(index,{name:event.target.value})}/><Field label="Barcode" value={item.barcode || ''} onChange={event => change(index,{barcode:event.target.value})}/><Field label="Price" type="number" step=".01" min="0" value={item.price === '' || item.price === undefined ? '' : moneyNumber(item.price)} onChange={event => change(index,{price:event.target.value === '' ? '' : paise(event.target.value)})}/><button className="text-button danger" type="button" onClick={() => setVariants(variants.filter((_,i) => i !== index))}>Remove</button></div>)}
  </ModalForm>;
}
