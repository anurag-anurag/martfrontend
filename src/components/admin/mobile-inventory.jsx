import { useState } from 'react';
import { Boxes, History, PackageOpen, TriangleAlert } from 'lucide-react';
import { price, qty } from '../../services/api.js';
import { Empty } from '../ui/index.jsx';
import { Data, day, Page } from './shared.jsx';
import { InventoryTime, LatestStockMovement } from './inventory-activity.jsx';
import { InventoryProductSearch } from './inventory-product-search.jsx';

const tabs = [['batches','Batches',Boxes],['movements','History',History],['reorder','Reorder',TriangleAlert]];
const activeVariants = product => product?.variants?.filter(row => !row.archived && row.active !== false) || [];

function InventoryCards({ rows, tab, currency, onStock, productFor }) {
  if(!rows.length)return <Empty title={tab==='batches'?'No stock batches':tab==='movements'?'No stock movements':'No matching reorder items'}/>;
  return <ul className="admin-inventory-cards">{rows.map(row=>{
    const product=tab==='reorder'?row:productFor(row.product?._id) || row.product;
    const variant=product?.variants?.find(item=>item.key===row.variant);
    const unit=product?.unit || '';
    const amount=tab==='batches'?row.quantity:tab==='movements'?row.delta:row.available;
    const figure=(tab==='movements'&&amount>0?'+':'')+qty(amount)+(unit?' '+unit:'');
    const batchMrp=row.mrp||product?.mrp;
    return <li key={row._id} className="admin-inventory-card">
      <div className="admin-inventory-card-head"><div><strong>{product?.name || 'Removed product'}</strong><small>{product?.sku || ''}{variant ? ` · ${variant.name}` : row.variant ? ` · ${row.variant}` : ''}</small></div><b>{figure}</b></div>
      {tab==='batches'&&<>
        <div className="admin-inventory-card-meta"><span>Batch {row.code || '—'}</span>{batchMrp>0&&<span>MRP {price(batchMrp,currency)}</span>}{row.expiresAt&&<span>Expires {day(new Date(+new Date(row.expiresAt)-1))}</span>}</div>
        <p className="text-xs text-muted">Batch updated <InventoryTime value={row.updatedAt || row.createdAt}/></p>
        {(row.manufacturedAt||row.packs?.length>0)&&<details><summary>Batch details</summary><div className="admin-inventory-card-meta">
          {row.manufacturedAt&&<span>Made {day(row.manufacturedAt)}</span>}
          {row.packs?.map(pack=><span key={pack.unitKey}>{pack.count} {pack.unitKey} sealed</span>)}
        </div></details>}
      </>}
      {tab==='movements'&&<>
        <div className="admin-inventory-card-meta"><span className="capitalize">{row.type.replaceAll('-',' ')}</span><span>After {qty(row.quantityAfter)}</span></div>
        <p className="text-xs text-muted"><InventoryTime value={row.createdAt}/></p>
        {(row.reason||row.reference)&&<p>{row.reason||row.reference}</p>}
      </>}
      {tab==='reorder'&&<>
        <div className="admin-inventory-card-meta"><span>{row.available?'Low stock':'Out of stock'}</span><span>Threshold {qty(row.threshold)}</span><span>Suggested {qty(row.suggested)} {unit}</span></div>
        <button type="button" className="secondary" onClick={()=>onStock(row._id)}><Boxes size={15}/> Update stock</button>
      </>}
    </li>;
  })}</ul>;
}

export function MobileInventory({ query, products, selected, trackedTotal, filter, onSelectProduct, tab, onTab, currency, onStock, onPack, forms }) {
  const [reorderView,setReorderView]=useState('all');
  const productFor=id=>products.find(row=>row._id===id);
  const chooseTab=(next,view='all')=>{setReorderView(view);onTab(next);};
  return <Page className="admin-inventory-native" title="Inventory" actions={<div className="admin-inventory-actions">
    <button type="button" className="primary" onClick={()=>onStock()}><Boxes size={17}/> Update stock</button>
    <button type="button" className="secondary" onClick={onPack}><PackageOpen size={17}/> Open pack</button>
  </div>}>
    <InventoryProductSearch filter={filter} onSelect={onSelectProduct} label={selected?.name}/>
    <div className="admin-inventory-tabs" role="group" aria-label="Inventory view">
      {tabs.map(([value,label,Icon])=><button key={value} type="button" aria-pressed={tab===value} onClick={()=>chooseTab(value)}><Icon size={16}/>{label}</button>)}
    </div>
    <Data query={query} loading="inventory">{data=>{
      const low=data.reorder.filter(row=>row.available>0);
      const empty=data.reorder.filter(row=>!row.available);
      const rows=tab==='reorder'?(reorderView==='low'?low:reorderView==='out'?empty:data.reorder):data[tab];
      const variants=activeVariants(selected);
      return <>
        <LatestStockMovement movement={data.movements[0]} onShowHistory={()=>chooseTab('movements')}/>
        <div className="adm-inventory-summary" aria-label="Stock health summary">
          <button type="button" className="adm-inventory-pill" onClick={()=>{chooseTab('batches');onSelectProduct(null);}}><strong>{trackedTotal ?? '—'}</strong><span>Catalogue items</span></button>
          <button type="button" className="adm-inventory-pill" aria-pressed={tab==='reorder'&&reorderView==='low'} onClick={()=>chooseTab('reorder','low')}><strong>{low.length}</strong><span>Low stock</span></button>
          <button type="button" className="adm-inventory-pill" aria-pressed={tab==='reorder'&&reorderView==='out'} onClick={()=>chooseTab('reorder','out')}><strong>{empty.length}</strong><span>Out of stock</span></button>
        </div>
        {tab==='batches'&&variants.length>0&&<details className="admin-inventory-card">
          <summary>Stock by variant</summary>
          <dl className="admin-inventory-variants">{variants.map(item=><div key={item.key}><dt>{item.name}</dt><dd>{qty(selected.stock?.[item.key]||0)} {selected.unit}</dd></div>)}</dl>
        </details>}
        <InventoryCards rows={rows} tab={tab} currency={currency} onStock={onStock} productFor={productFor}/>
      </>;
    }}</Data>
    {forms}
  </Page>;
}
