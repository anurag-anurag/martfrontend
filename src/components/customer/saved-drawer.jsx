import { priceLine } from '../../../Shared/pricing.mjs';
import { Clock3,Heart,ListPlus,ShoppingBag,Trash2,Volume2 } from 'lucide-react';
import { imageFor,milli,qty } from '../../services/api.js';
import { message } from '../../store/kiosk.js';
import { Dialog,Empty,Failure } from '../ui/index.jsx';
import { StoreSkeleton } from './storefront-visuals.jsx';
import { RetailPrice } from './retail-price.jsx';
import { localName,minimum,photoVariant,phrase } from '../../utils/kiosk.js';

export const savedKeys = ['favourites','shoppingList','recentlyViewed'];
const labels = {
  shoppingList:['Shopping list','खरीदारी सूची',ListPlus],
  recentlyViewed:['Recently viewed','हाल ही में देखे गए',Clock3],
  favourites:['Your favourites','आपके पसंदीदा',Heart],
};
export function SavedDrawer({ kind,locale,settings,saved,profile,categories,onAdd,onOpen,onClose,changeList,updateProfile,onSpeak }) {
  const t = (a,b) => phrase(locale,a,b);
  const [en,hi,Icon] = labels[kind];
  const list = kind === 'shoppingList';
  const ids = profile[kind] || [];
  const byId = new Map((saved.data || []).map(product => [product._id,product]));
  const rows = list ? profile.shoppingItems : ids.map(product => ({product,variant:'',quantity:1000}));
  const addList=()=>{
    const selections=rows.flatMap(item=>{
      const product=byId.get(item.product);
      const max=product?.stock?.[item.variant||'base']||0;
      return max?[{...item,product,quantity:Math.min(item.quantity,max)}]:[];
    });
    if(selections.length)void onAdd(selections);
    else message(t('No items are currently available.','अभी कोई सामान उपलब्ध नहीं है।'),'error');
  };
  return <Dialog drawer fullscreenMobile backLabel={t('Back','वापस')} title={t(en,hi)} subtitle={rows.length ? `${rows.length} ${t('items','उत्पाद')}` : ''} onClose={onClose}>
    {!rows.length ? <Empty title={t('No products here yet','अभी कोई उत्पाद नहीं है')} description={list ? t('Open any product and add it to your list.','किसी उत्पाद को खोलकर सूची में जोड़ें।') : t('Browse the catalogue to get started.','शुरू करने के लिए कैटलॉग देखें।')}/>
      : saved.isError ? <Failure query={saved}/> : saved.isPending ? <StoreSkeleton count={2} label={t("Loading saved products…","सहेजे गए उत्पाद लोड हो रहे हैं…")}/> : <>
      <div className="flex justify-between gap-2 text-sm text-muted"><span className="inline-flex items-center gap-2"><Icon size={17}/>{rows.length} {t('items','उत्पाद')}</span>
      <button className="text-button danger min-h-8" onClick={() => list ? changeList([]) : updateProfile(kind,null)}><Trash2 size={15}/>{kind === 'recentlyViewed' ? t('Clear browsing history','इतिहास साफ़ करें') : t('Clear list','सूची साफ़ करें')}</button></div>
      <ul className="grid gap-2">{rows.map(item => {
        const product = byId.get(item.product);
        const key = item.product + ':' + item.variant;
        const variant = product?.variants.find(value => value.key === item.variant);
        const update = quantity => changeList(rows.map(row => row === item ? {...row,quantity} : row));
        return <li key={key} className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-line bg-soft p-2.5">
          {product ? <img className="size-14 rounded-xl border border-line bg-card object-contain p-1" src={photoVariant(imageFor(product,categories), 320)} alt=""/> : <Icon className="mx-auto text-muted" size={23}/>}
          <div className="min-w-0"><button className="block max-w-full text-left text-sm font-semibold hover:text-accent" disabled={!product} onClick={() => onOpen(product)}>{product ? localName(product,locale) : t('Product unavailable','उत्पाद उपलब्ध नहीं है')}</button>{product&&settings.experience.prices&&<RetailPrice compact quote={priceLine(product,item.variant,1000,0,0,product.pricingDay)} currency={settings.currency} locale={locale}/>}{variant && <small className="text-muted">{variant.name}</small>}
          {list && product && <label className="mt-1 flex items-center gap-1.5 text-xs text-muted">{t('Quantity','मात्रा')}<input placeholder={t("Qty", "मात्रा")} className="w-[5rem] py-1" type="number" aria-label={t('Quantity for ','मात्रा: ') + localName(product,locale)} min={minimum(product.unit)} max={100000} step={minimum(product.unit)} value={qty(item.quantity)} onChange={event => {
            const amount=milli(event.target.value);
            if (event.target.validity.valid && amount > 0) update(amount);
          }}/></label>}</div>
          {kind !== 'recentlyViewed' && <button className="icon-button danger" aria-label={t('Remove','हटाएं')+(product?' '+localName(product,locale):'')} onClick={() => list ? changeList(rows.filter(row => row !== item)) : updateProfile(kind,item.product)}><Trash2 size={17}/></button>}
        </li>;
      })}</ul>
      {list && <>{onSpeak&&<button className="secondary w-full" onClick={onSpeak}><Volume2 size={17}/>{t('Read shopping list','सूची सुनें')}</button>}<button className="primary w-full" onClick={addList}><ShoppingBag size={17}/>{t('Add available items to bag','उपलब्ध सामान बैग में जोड़ें')}</button></>}
    </>}
  </Dialog>;
}
