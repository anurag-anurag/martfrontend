import { activeProductVariants, defaultSelectableVariantKey, effectiveStockVariant, hasIndividualVariantStock, isPhotoVariantProduct, priceLine, requiresVariantSelection, retailDay, variantTypeLabel } from '../../../Shared/pricing.mjs';
import { activeSellingUnits, availableForUnit, wholeUnit } from '../../utils/kiosk.js';
import { useSearchParams } from 'react-router-dom';
import { useEffect,useId,useRef,useState,useSyncExternalStore } from "react";
import { isNativeAdmin } from '../../services/admin-native.js';
import {
  Banknote,
  ChevronDown,
  CircleCheck,
  ClipboardList,
  CreditCard,
  Download,
  Eye,
  Lock,
  MessageCircle,
  Package,
  PackageCheck,
  PackagePlus,
  PackageX,
  Pencil,
  Plus,
  Printer,
  ScanLine,
  Receipt as ReceiptIcon,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  api,
  imageFor,
  milli,
  paise,
  parameters,
  price,
  qty,
  send,
  uuid,
} from "../../services/api.js";
import { message } from "../../store/kiosk.js";
import { emitFeedback } from "../../services/feedback.js";
import { printDocument } from '../../services/print-document.js';
import { BrandLogo, Dialog, Empty, Field, Pager, useAction, useAdmin, useSession, Select } from "../../components/ui/index.jsx";
import {
  Data,
  ModalForm,
  Page,
  Panel,
  Table,
  timestamp,
  today,
  useCompactAdmin,
} from "../../components/admin/shared.jsx";

import { EditBillModal, formatEditWindowLeft, isSaleEditableClient } from '../../components/admin/bill-editor.jsx';
import { InvoiceSharing,invoicePdfPath } from '../../components/admin/invoice-sharing.jsx';
import { CustomerPicker } from '../../components/admin/customer-picker.jsx';
import { DeliveryActions,DeliveryStatus } from '../../components/admin/whatsapp-delivery.jsx';
import { ShoppingRequests } from '../../components/admin/shopping-requests.jsx';

const methods = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["credit", "Customer credit"],
];
const paymentIcons={cash:Banknote,upi:Smartphone,card:CreditCard,credit:Wallet};
export const allowedMethods = (credit = false) =>
  methods.slice(0, credit ? 4 : 3).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
const unitStep = (unit) => (wholeUnit(unit) ? 1 : 0.001);
const serializeCart = (rows) => rows.map((row) => ({
  product: row.product._id,
  variant: row.variant || '',
  sellUnit: row.sellUnit || '',
  quantity: milli(row.count),
}));
const phoneLayout = '(max-width: 767px)';
const isPhoneLayout = () => window.matchMedia(phoneLayout).matches;
function subscribeToPhoneLayout(callback) {
  const media = window.matchMedia(phoneLayout);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

export function POS({ store }) {
  const phone = useSyncExternalStore(subscribeToPhoneLayout, isPhoneLayout, () => false);
  const productPickerId = useId();
  const [pickerOpen, setPickerOpen] = useState(null);
  const action = useAction();
  const [params,setParams]=useSearchParams();
  const incoming=params.get("reference");
  const linkedCustomer=params.get('customer');
  const tool=params.get('tool');
  const [q, setQ] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [productPage, setProductPage] = useState(1);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState(linkedCustomer||"");
  const [pickedCustomer, setPickedCustomer] = useState(null);
  const [delivery,setDelivery]=useState({});
  const [waOpen, setWaOpen] = useState(false);
  const [request, setRequest] = useState(null);
  const [tenders, setTenders] = useState([
    { method: "cash", amount: "", reference: "" },
  ]);
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [syncingQr, setSyncingQr] = useState(false);
  const [qrOutOfSync, setQrOutOfSync] = useState(false);
  const [options, setOptions] = useState(null);
  const [showRequests, setShowRequests] = useState(incoming?"reference":"");
  const last = useRef(null);
  const lastSyncedRef = useRef('');
  const knownServerTsRef = useRef(0);
  const syncingQrRef = useRef(false);
  const scanInput=useRef(null);
  const billPanel=useRef(null);
  useEffect(() => {
    if (!isNativeAdmin() || (!busy && !cart.length)) return;
    const workspace = document.querySelector('[data-admin-native]');
    if (!workspace) return;
    workspace.dataset.nativePosDraft = busy ? 'saving' : 'draft';
    return () => { delete workspace.dataset.nativePosDraft; };
  }, [busy, cart.length]);
  const qrEnabled=store.experience.mode==='shopping'&&store.experience.shoppingBag&&store.experience.qrCheckout;
  useEffect(()=>{
    if(incoming)setShowRequests('reference');
    else if((tool==='pass-barcode'||tool==='qr')&&qrEnabled)setShowRequests('scan');
    else if(tool==='barcode') {
      setPickerOpen(true);
      const frame=requestAnimationFrame(()=>scanInput.current?.focus());
      return ()=>cancelAnimationFrame(frame);
    }
  },[incoming,tool,qrEnabled]);
  const choices = useAdmin(
    "pos-products",
    "/admin/products?" + parameters({
      q,
      status: "active",
      ...(stockFilter !== "all" ? { availability: stockFilter } : {}),
      page: productPage,
      limit: 12,
    }),
  );
  const liveQr = useAdmin(
    "pos-active-qr",
    "/admin/requests/item/" + request?._id,
    !!request?._id,
    2500,
  );
  useEffect(() => {
    if (!request?._id || !liveQr.data?.pricingFingerprint || syncingQrRef.current) return;
    const serverTs = new Date(liveQr.data.updatedAt || 0).getTime();
    if (serverTs > knownServerTsRef.current && liveQr.data.pricingFingerprint !== request.quote) {
      setQrOutOfSync(true);
    }
  }, [request?._id, request?.quote, liveQr.data?.pricingFingerprint, liveQr.data?.updatedAt]);
  const selectedDetail = useAdmin(
    'customer-detail',
    '/admin/customers/' + customer,
    !!customer && customer !== pickedCustomer?._id && customer !== request?.customer?._id,
  );
  const linkedActive = selectedDetail.data?.status === 'active' ? selectedDetail.data : null;
  const clearCustomerLink=()=>{
    if(!linkedCustomer)return;
    const next=new URLSearchParams(params);
    next.delete('customer');
    setParams(next,{replace:true});
  };
  const billing=useAdmin('whatsapp-availability','/admin/whatsapp-billing/availability',true,15000);
  const billingMode=billing.data?.mode||'free';
  const account=(customer && pickedCustomer?._id===customer ? pickedCustomer : null)
    || (linkedActive?._id===customer ? linkedActive : null)
    || (customer && request?.customer?._id===customer ? request.customer : null);
  const unresolvedCustomer=!!linkedCustomer&&customer===linkedCustomer&&!account;
  const isRegistered=!!(account||request?.contact?.kind==='registered');
  const buyerName=delivery.name??account?.name??request?.contact?.name??'';
  const buyerMobile=delivery.mobile??(request?.contact?.mobile||account?.phone||'');
  const credit=tenders.some(row=>row.method==='credit');
  const format = (amount) => price(amount, store.currency);
  const day=retailDay(new Date(),store.timezone);
  const calculate = row => priceLine(row.product,row.variant,milli(row.count),store.taxEnabled?row.product.tax:0,paise(row.discount),day,{sellUnit:row.sellUnit||'',unitQuantity:milli(row.count),policy:store.unitPricing});
  const total = cart.reduce((sum, row) => sum + calculate(row).total, 0);
  const tax = cart.reduce((sum, row) => sum + calculate(row).gst, 0);
  const net = total - tax;
  const discount=cart.reduce((sum,row)=>sum+calculate(row).discount,0);
  const hasBill = cart.length > 0 || !!request;
  const productsExpanded = pickerOpen ?? !hasBill;
  const add = (product, variant = '', sellUnit = '', scanned = false) => {
    const resolvedVariant = variant || defaultSelectableVariantKey(product, availableForUnit);
    const unitKey = sellUnit || '';
    const stock = availableForUnit(product, resolvedVariant, unitKey);
    if (!stock) return message("No sellable stock for this option.", "error");
    if (phone && !hasBill) setPickerOpen(false);
    const by = Math.min(1, qty(stock));
    const key = product._id + ":" + resolvedVariant + ":" + unitKey;
    setCart((rows) =>
      rows.some((row) => row.key === key)
        ? rows.map((row) =>
            row.key === key
              ? { ...row, count: Math.min(qty(stock), Number(row.count) + by) }
              : row,
          )
        : [...rows, { key, product, variant: resolvedVariant, sellUnit: unitKey, count: by, discount: 0 }],
    );
    if (scanned) emitFeedback('qr-scan');
  };
  const update = (key, patch) =>
    setCart((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  const amountAt = (index) =>
    index === 0 && tenders.length === 1 && tenders[0].amount === ""
      ? total
      : paise(tenders[index].amount);
  const stockIssue=cart.some(row=>{
    const availUnits=availableForUnit(row.product,row.variant,row.sellUnit||'');
    if(milli(row.count)>availUnits||row.unavailable)return true;
    const stockKey=effectiveStockVariant(row.product,row.variant);
    const baseAvail=row.product.stock?.[stockKey||'base']||0;
    const usedBase=cart.filter(other=>other.product._id===row.product._id&&effectiveStockVariant(other.product,other.variant)===stockKey).reduce((s,other)=>s+(calculate(other)?.baseQuantity||0),0);
    return usedBase>baseAvail;
  });
  useEffect(() => {
    if (!request?._id || qrOutOfSync || busy || stockIssue || !cart.length) return undefined;
    const items = serializeCart(cart);
    const encoded = JSON.stringify(items);
    if (encoded === lastSyncedRef.current) return undefined;
    const timer = setTimeout(async () => {
      syncingQrRef.current = true;
      setSyncingQr(true);
      try {
        const updated = await send('/admin/requests/' + request._id + '/items', { items }, 'PATCH');
        lastSyncedRef.current = encoded;
        knownServerTsRef.current = new Date(updated.updatedAt || Date.now()).getTime();
        setRequest(updated);
      } catch (err) {
        if (err?.status === 409) setQrOutOfSync(true);
      } finally {
        syncingQrRef.current = false;
        setSyncingQr(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [request?._id, qrOutOfSync, busy, stockIssue, cart]);
  const paid = tenders.reduce((sum, _, i) => sum + amountAt(i), 0);
  const submit = async (event) => {
    event.preventDefault();
    if(unresolvedCustomer)return;
    setBusy(true);
    try {
      const body = {
        customer: customer || undefined,
        request: request?._id,
        quote:request?.quote,
        ...(Object.keys(delivery).length&&{buyer:{name:buyerName,mobile:buyerMobile},whatsappConsent:billingMode==='cloud'&&!credit&&!!delivery.consent}),
        items: cart.map((row) => ({
          product: row.product._id,
          variant: row.variant,
          sellUnit: row.sellUnit || '',
          quantity: milli(row.count),
          discount: paise(row.discount),
        })),
        payments: tenders
          .map((row, index) => ({
            method: row.method,
            amount: amountAt(index),
            reference: row.reference,
          }))
          .filter((row) => row.amount > 0),
      };
      const payload = JSON.stringify(body);
      if (last.current?.payload !== payload)
        last.current = { payload, key: uuid() };
      const paidInFull=total>0&&body.payments.filter(row=>row.method!=='credit').reduce((sum,row)=>sum+row.amount,0)===total;
      const sale = await action(
        () => send("/admin/sales", { ...body, key: last.current.key }),
        "Sale completed",paidInFull ? 'payment' : 'billing',
      );
      setCart([]);
      setPickerOpen(null);
      setRequest(null);
      setCustomer("");setPickedCustomer(null);setDelivery({});setWaOpen(false);setQrOutOfSync(false);lastSyncedRef.current='';
      clearCustomerLink();
      setTenders([{ method: "cash", amount: "", reference: "" }]);
      last.current = null;
      setReceipt({id:sale._id,paymentSuccess:paidInFull});
    } catch (error) {
      if (error?.status === 409 && request?._id) setQrOutOfSync(true);
    } finally {
      setBusy(false);
    }
  };
  const accept=row=>{
    const list=row.items.map(item=>({
      key:item.product+':'+(item.variant||'')+':'+(item.sellUnit||''),
      product:item.productDetails||{_id:item.product,name:item.name,unit:'piece',variants:[],sellingUnits:[],stock:{},price:0,tax:0},
      count:qty(item.sellQuantity??item.quantity),variant:item.variant||'',variantName:item.variantName||'',variantType:item.variantType||'',variantShadeNumber:item.variantShadeNumber||'',variantColor:item.variantColor||'',variantFinish:item.variantFinish||'',variantSize:item.variantSize||'',variantAttributes:item.variantAttributes||[],variantSku:item.variantSku||'',variantImage:item.variantImage||'',sellUnit:item.sellUnit||'',discount:0,unavailable:!item.active,
    }));
    if(row.items.some(item=>!item.active||item.available<item.quantity))message('Review unavailable products or quantities before completing this sale.','warning');
    lastSyncedRef.current = JSON.stringify(serializeCart(list));
    knownServerTsRef.current = new Date(row.updatedAt || 0).getTime();
    setQrOutOfSync(false);
    if (!request) setPickerOpen(false);
    setDelivery({});setWaOpen(false);setCart(list);setRequest(row);setCustomer(row.customer?._id||row.customer||'');
    setPickedCustomer(row.customer && typeof row.customer === 'object' ? row.customer : null);setShowRequests('');setParams({});
  };
  const syncActiveQr = async () => {
    if (!request?._id) return;
    syncingQrRef.current = true;
    setSyncingQr(true);
    try {
      const latest = await send('/admin/requests/' + request._id + '/process', {});
      accept(latest);
      message('QR synced with latest items');
    } catch (error) {
      message(error.message, 'error');
    } finally {
      syncingQrRef.current = false;
      setSyncingQr(false);
    }
  };
  const stockFilterButtons = (
    <div className="flex items-center gap-1" role="group" aria-label="Filter products by stock">
      {[
        ['all', 'All products (default)', Package, 'border-accent bg-tint text-accent'],
        ['in', 'In stock', PackageCheck, 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'],
        ['out', 'Out of stock', PackageX, 'border-rose-500/50 bg-rose-500/12 text-rose-700 dark:text-rose-300'],
      ].map(([key, label, Icon, activeClass]) => {
        const selected = stockFilter === key;
        return (
          <button
            key={key}
            type="button"
            className={'icon-button size-9 border ' + (selected ? activeClass : 'border-line bg-soft text-muted hover:text-ink')}
            title={label}
            aria-label={label}
            aria-pressed={selected}
            onClick={() => {
              setStockFilter(key);
              setProductPage(1);
            }}
          >
            <Icon size={17} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
  const productsPanel = (
    <Panel key="products" className="pos-picker" title={phone ? undefined : "Find products"} aside={phone ? undefined : stockFilterButtons}>
      {phone && <button type="button" className="pos-picker-toggle" aria-expanded={productsExpanded}
        aria-controls={productPickerId} onClick={()=>setPickerOpen(!productsExpanded)}>
        <PackagePlus size={19} aria-hidden="true"/> <span>Add products</span>
        <ChevronDown size={18} aria-hidden="true"/>
      </button>}
      <div id={productPickerId} className="pos-picker-body" hidden={phone && !productsExpanded}>
        {phone && <div className="mb-2 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-muted">Stock filter</span>{stockFilterButtons}</div>}
        <form
          className="search"
          onSubmit={async (event) => {
            event.preventDefault();
            const term = q.trim();
            if (!term) return;
            try {
              const row = await api(
                "/admin/products/scan/" + encodeURIComponent(term),
              );
              add(row, row.scannedVariant, row.scannedUnit || '', true);
              setQ("");
              setProductPage(1);
            } catch (error) {
              message(error.message, "error");
            }
          }}
        >
          <Search size={18} />
          <input
            id="pos-scan"
            ref={scanInput}
            aria-label="Scan barcode or SKU"
            value={q}
            onChange={(event) => { setQ(event.target.value); setProductPage(1); }}
            placeholder="Product, SKU or barcode"
          />
          {q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => { setQ(""); setProductPage(1); }}
            >
              <X size={16} />
            </button>
          )}
          <button className="icon-button" aria-label="Add scanned product" title="Add by barcode or SKU">
            <Plus size={17} />
          </button>
        </form>
        <Data query={choices} loading="pos-items">
          {(data) =>
            data.items.length ? (
              <>
                <div className="pos-products">
                  {data.items.map((row) => {
                    const activeVars = activeProductVariants(row);
                    const hasUnits=store.unitPricing?.multiUnitSelling!==false&&row.multiUnitEnabled&&row.sellingUnits?.some(u=>u.active!==false);
                    return (
                    <button
                      key={row._id}
                      onClick={() =>
                        activeVars.length || hasUnits ? setOptions(row) : add(row, "", "")
                      }
                      disabled={!row.available}
                    >
                      <img src={imageFor(row)} alt="" />
                      <span>
                        <strong>{row.name}</strong>
                        <small>
                          {row.sku}{activeVars.length ? ` · ${activeVars.length} ${variantTypeLabel(row).toLowerCase()}${activeVars.length===1?'':'s'}` : ''} · {qty(row.available)} {row.unit}
                          {row.mrpUpdate?.hasPendingMrp ? ` · Old MRP ${format(row.mrpUpdate.currentMrp)} first (New ${format(row.mrpUpdate.upcomingMrp)} next)` : row.mrpUpdate?.recentlyUpdated ? ` · MRP updated ${format(row.mrpUpdate.currentMrp)}` : ''}
                        </small>
                      </span>
                      <strong className="whitespace-nowrap">{format(priceLine(row,'',1000,0,0,day,{policy:store.unitPricing}).sellingPrice)}</strong>
                      <Plus size={17} />
                    </button>
                  );})}
                </div>
                <Pager page={productPage} pages={Math.ceil((data.total || 0) / 12)} onPage={setProductPage} />
              </>
            ) : (
              <Empty title={stockFilter === 'in' ? 'No matching in-stock products' : stockFilter === 'out' ? 'No matching out-of-stock products' : 'No matching products'} />
            )
          }
        </Data>
      </div>
    </Panel>
  );
  const clearBill = () => {
    setCart([]);
    setPickerOpen(null);
    setRequest(null);
    setCustomer("");
    setPickedCustomer(null);
    setDelivery({});
    setWaOpen(false);
    setQrOutOfSync(false);
    lastSyncedRef.current = '';
    knownServerTsRef.current = 0;
    clearCustomerLink();
    setTenders([{ method: "cash", amount: "", reference: "" }]);
  };
  const clearBillButton = (
    <button type="button" className="icon-button pos-icon danger" aria-label="Clear bill" title="Clear bill" onClick={clearBill}>
      <Trash2 size={17} aria-hidden="true"/>
    </button>
  );
  const currentBill = (
    <Panel
      key="bill"
      className="pos-current"
      title="Current bill"
      aside={
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {request && <span className="status active max-w-[14rem] truncate sm:max-w-none">In Billing · {request.code}</span>}
          {!isRegistered && (
            <button
              type="button"
              className={'icon-button size-9 border ' + (waOpen || buyerMobile.trim() ? 'border-accent bg-tint text-accent' : 'border-line bg-soft text-muted hover:text-ink')}
              title={billingMode==='disabled'?'Invoice customer (optional)':'WhatsApp invoice (optional)'}
              aria-expanded={waOpen}
              onClick={() => setWaOpen(v => !v)}
            >
              <MessageCircle size={17} />
              <span className="sr-only">{billingMode==='disabled'?'Invoice customer (optional)':'WhatsApp invoice (optional)'}</span>
            </button>
          )}
        </div>
      }
    >
      <form ref={billPanel} className="grid gap-3 pos-complete-form" onSubmit={submit}>
        {request && (
          <div className={'pos-contact rounded-xl border px-3 py-2 text-xs ' + (qrOutOfSync ? 'border-[var(--warning)] bg-[color-mix(in_srgb,var(--warning)_14%,var(--card))]' : 'border-line bg-tint')}>
            <div className="min-w-0">
              <div className="pos-contact-identity">
                <strong className="text-sm">{request.contact?.name || 'Guest'}</strong>
                {request.contact?.mobile && <span className="text-muted whitespace-nowrap">{request.contact.mobile}</span>}
              </div>
              <span className={'block text-[11px] font-semibold ' + (qrOutOfSync ? 'text-[var(--warning)]' : 'text-muted')}>
                {qrOutOfSync
                  ? 'Pass updated by customer · Sync before payment'
                  : syncingQr
                    ? 'Syncing pass…'
                    : 'Synced with customer pass'}
              </span>
            </div>
            <button
              type="button"
              className="icon-button pos-icon pos-pass-sync"
              data-needs-sync={qrOutOfSync||undefined}
              title="Sync billing pass"
              aria-label="Sync billing pass"
              disabled={syncingQr || busy}
              onClick={syncActiveQr}
            >
              <RefreshCw size={17} aria-hidden="true" className={syncingQr ? 'animate-spin' : ''} />
            </button>
          </div>
        )}
        {!(request && isRegistered) && (
          <Field label={request ? "Link customer account (optional)" : "Customer"}>
            <CustomerPicker
              value={customer}
              selectedCustomer={account}
              fallbackLabel={request ? "Use billing pass contact" : "Walk-in customer"}
              disabled={!!request?.customer}
              onChange={(nextId, nextRow) => {
                setCustomer(nextId);
                setPickedCustomer(nextRow || null);
                setDelivery({});
                setWaOpen(false);
                clearCustomerLink();
              }}
            />
          </Field>
        )}
        {waOpen && !isRegistered && (
          <div className="grid gap-2 rounded-xl border border-line bg-soft/60 p-3 sm:grid-cols-2">
            <Field placeholder="Priya Sharma" label="Invoice customer name" maxLength={120} value={buyerName} onChange={e=>setDelivery(row=>({...row,name:e.target.value}))}/>
            <Field placeholder="9876543210" label={billingMode==='disabled'?'Customer mobile number':'WhatsApp mobile number'} type="tel" maxLength={30} value={buyerMobile} onChange={e=>setDelivery(row=>({...row,mobile:e.target.value,consent:false}))}/>
            {billingMode==='cloud'&&<label className="flex items-start gap-2 text-xs sm:col-span-full"><input type="checkbox" checked={!!delivery.consent&&!credit} disabled={!buyerMobile.trim()||credit} onChange={e=>setDelivery(row=>({...row,consent:e.target.checked}))}/> Send invoice on WhatsApp</label>}
          </div>
        )}
        {unresolvedCustomer&&<p className="form-error" role="status">{selectedDetail.isPending?'Loading customer…':<>The selected customer is unavailable or archived. <button type="button" className="text-button" onClick={()=>{setCustomer('');setPickedCustomer(null);clearCustomerLink();}}>Use walk-in customer</button></>}</p>}
        {cart.length ? (
          <div className="bill-items">
            {cart.map((row) => {
              const unitObj = row.sellUnit ? (row.product.sellingUnits || []).find(u => u.key === row.sellUnit) : null;
              const variantObj = row.product.variants?.find(item => item.key === row.variant);
              const linePhoto = variantObj?.images?.[0] || row.variantImage || imageFor(row.product);
              const variantLabel = variantObj?.name || row.variantName || (row.variant ? row.variant : '');
              const stock = qty(availableForUnit(row.product, row.variant, row.sellUnit || ''));
              const step = unitStep(unitObj ? unitObj.name : row.product.unit);
              const quote=calculate(row);
              const extraUnits=activeSellingUnits(row.product,{multiUnitSelling:store.unitPricing?.multiUnitSelling!==false},row.variant);
              return (
                <div className="bill-row" key={row.key}>
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <div className="pos-line-title min-w-0 flex-1">
                      <img src={linePhoto} alt="" loading="lazy"/>
                      <div className="min-w-0">
                        <strong>{row.product.name}</strong>
                        {variantLabel && <small className="block truncate text-muted">{variantLabel}</small>}
                        <small>
                          <span className="font-bold text-ink">{format(quote.total)}</span>
                          {[
                            unitObj ? `${unitObj.name} (${qty(quote.baseQuantity)} ${row.product.unit})` : null,
                            Number(row.count) !== 1 ? `${format(quote.sellingPrice)}/${unitObj ? unitObj.name : row.product.unit}` : null,
                            quote.savings > 0 ? `Save ${format(quote.savings)}` : null,
                            quote.appliedOffer,
                            quote.batchSplits?.length > 1
                              ? quote.batchSplits.map(s => `${qty(s.sellQuantity)}×${format(s.price)}`).join(' + ')
                              : (row.product.mrpUpdate?.hasPendingMrp ? `Old MRP ${format(row.product.mrpUpdate.currentMrp)} first` : null),
                          ].filter(Boolean).map((part, idx) => <span key={idx}> · {part}</span>)}
                        </small>
                      </div>
                    </div>
                    <button
                      className="icon-button danger size-8 shrink-0"
                      type="button"
                      aria-label={"Remove " + row.product.name}
                      title="Remove"
                      onClick={() =>
                        setCart((rows) =>
                          rows.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="pos-line-fields" data-unit-options={extraUnits.length>0||undefined}>
                    {extraUnits.length>0&&(
                      <div className="field pos-unit-field">
                        <label htmlFor={'pos-unit-' + row.key}>Unit</label>
                        <Select
                          id={'pos-unit-' + row.key}
                          aria-label={'Unit for ' + row.product.name}
                          value={row.sellUnit||''}
                          onChange={e=>{
                            const nextUnit=e.target.value;
                            const nextKey=row.product._id+':'+row.variant+':'+nextUnit;
                            if(cart.some(other=>other.key===nextKey&&other.key!==row.key))return;
                            update(row.key,{key:nextKey,sellUnit:nextUnit,count:1});
                          }}
                        >
                          <option value="">{row.product.unit}</option>
                          {extraUnits.map(u=><option key={u.key} value={u.key}>{u.name}</option>)}
                        </Select>
                      </div>
                    )}
                    <div className="field pos-number-field">
                      <label htmlFor={'pos-qty-' + row.key}>Qty</label>
                      <input
                        placeholder="1"
                        id={'pos-qty-' + row.key}
                        type="number"
                        min={step}
                        max={stock}
                        step={step}
                        required
                        disabled={row.unavailable||!stock}
                        value={row.count}
                        onChange={(event) =>
                          update(row.key, { count: event.target.value })
                        }
                      />
                    </div>
                    <div className="field pos-number-field">
                      <label htmlFor={'pos-disc-' + row.key}>Disc %</label>
                      <input
                        placeholder="5"
                        id={'pos-disc-' + row.key}
                        aria-label="Manual discount %"
                        type="number"
                        min="0"
                        max="100"
                        step=".01"
                        value={row.discount}
                        onChange={(event) =>
                          update(row.key, { discount: event.target.value })
                        }
                      />
                    </div>
                  </div>
                  {(row.unavailable||Number(row.count)>stock) && (
                    <p className="form-error">Only {stock} available.</p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <Empty
            title="Your bill is empty"
            description="Scan a barcode or choose a product."
          />
        )}
        <div className="bill-totals">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
            <span>Subtotal: <strong className="text-ink">{format(net+discount)}</strong></span>
            {discount>0&&<span>Discount: <strong className="text-accent">−{format(discount)}</strong></span>}
            {store.taxEnabled&&<span>GST: <strong className="text-ink">{format(tax)}</strong></span>}
          </div>
          <span className="grand-total">
            Total amount <strong>{format(total)}</strong>
          </span>
        </div>
        {cart.length > 0 && (
          <section className="pos-payment-section" aria-label="Payment">
            <div className="pos-payment-heading">
              <h3 className="flex items-center gap-2"><Wallet size={17}/>Payment</h3>
              <div className="pos-payment-tools">
                <button type="button" className="icon-button pos-icon" aria-label="Split payment" title="Split payment"
                  disabled={tenders.length >= 8}
                  onClick={()=>setTenders(rows=>[...rows,{method:"upi",amount:"",reference:""}])}>
                  <Plus size={17} aria-hidden="true"/>
                </button>
                {clearBillButton}
              </div>
            </div>
            {tenders.map((row, index) => {
              const PaymentIcon=paymentIcons[row.method]||Wallet;
              const change = (key, value) =>
                setTenders((rows) =>
                  rows.map((item, i) =>
                    i === index ? { ...item, [key]: value } : item,
                  ),
                );
              return (
                <div className="payment-row pos-payment-row" data-split={tenders.length>1||undefined} key={index}>
                  <Field label={<span className="flex items-center gap-1"><PaymentIcon size={15}/>Payment method</span>}>
                    <Select
                      aria-label="Payment method"
                      value={row.method}
                      onChange={(event) =>
                        change("method", event.target.value)
                      }
                    >
                      {allowedMethods(!!customer)}
                    </Select>
                  </Field>
                  <Field
                    label="Amount"
                    type="number"
                    min="0"
                    step=".01"
                    placeholder={tenders.length === 1 ? total / 100 : "0"}
                    value={row.amount}
                    onChange={(event) =>
                      change("amount", event.target.value)
                    }
                  />
                  <Field
                    placeholder={row.method==="upi" ? "UPI transaction ID" : row.method==="card" ? "Card receipt reference" : "Optional reference"}
                    label="Reference"
                    value={row.reference}
                    onChange={(event) =>
                      change("reference", event.target.value)
                    }
                  />
                  {tenders.length > 1 && (
                    <button
                      type="button"
                      className="icon-button pos-icon pos-payment-remove danger"
                      aria-label="Remove payment"
                      title="Remove payment"
                      onClick={() =>
                        setTenders((rows) =>
                          rows.filter((_, i) => i !== index),
                        )
                      }
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              );
            })}
            {paid !== total && (
              <p className="form-error">
                Payments recorded {format(paid)} · Total {format(total)}
              </p>
            )}
          </section>
        )}
        <div className="pos-pay-bar" data-has-cart={cart.length>0||undefined}>
          <div className="pos-pay-amount"><small>Amount payable</small><strong>{format(total)}</strong></div>
          <button className="primary pos-complete" aria-label="Complete sale" disabled={busy || !cart.length || paid !== total || stockIssue || unresolvedCustomer || qrOutOfSync}>
            <CircleCheck size={18}/>{busy ? "Completing…" : qrOutOfSync ? "Sync pass first" : "Complete payment"}
          </button>
        </div>
        {!cart.length&&request&&<div className="pos-payment-tools justify-end">{clearBillButton}</div>}
      </form>
    </Panel>
  );
  const openBill = () => billPanel.current?.scrollIntoView({block:'start'});
  return (
    <Page title="Point of sale" actions={
      <div className="pos-toolbar" role="group" aria-label="Billing tools">
        {qrEnabled&&<button type="button" className="icon-button pos-icon" aria-label="Scan Customer Billing Pass Barcode"
          title="Scan billing pass" onClick={()=>setShowRequests('scan')}>
          {isNativeAdmin()?<span className="admin-bill-scan-icon" aria-hidden="true"><ScanLine size={19}/><span className="adm-pos-scan-beam"/></span>:<ScanLine size={18} aria-hidden="true"/>}
        </button>}
        <button type="button" className="icon-button pos-icon" aria-label="Enter Reference Number"
          title="Enter reference" onClick={()=>setShowRequests('reference')}><Search size={18} aria-hidden="true"/></button>
        <button type="button" className="icon-button pos-icon" aria-label="Pending Shopping Requests"
          title="Shopping requests" onClick={()=>setShowRequests('pending')}><ClipboardList size={18} aria-hidden="true"/></button>
        {hasBill&&<button type="button" className="icon-button pos-icon pos-open-bill" aria-label="View bill"
          title="View bill" onClick={openBill}><ReceiptIcon size={18} aria-hidden="true"/></button>}
      </div>
    }>
      <div className="pos-layout">
        {phone && hasBill ? [currentBill, productsPanel] : [productsPanel, currentBill]}
      </div>
      {receipt && <Receipt {...receipt} onClose={() => setReceipt(null)} />}
      {options && (() => {
        const photoMode = isPhotoVariantProduct(options);
        const unitPolicyPos = { multiUnitSelling: store.unitPricing?.multiUnitSelling !== false };
        const hasAnyExtraUnits = ['', ...activeProductVariants(options).map(variant => variant.key)]
          .some(key => activeSellingUnits(options, unitPolicyPos, key).length > 0);
        const compactPhotoTiles = photoMode && !hasAnyExtraUnits;
        const rows = [...(requiresVariantSelection(options) || (activeProductVariants(options).length && !(options.stock?.base > 0) && (hasIndividualVariantStock(options) || !activeProductVariants(options).some(v => v.color))) ? [] : [{ key: "", name: "Standard", images: options.images }]), ...activeProductVariants(options)];
        return (
          <Dialog title={options.name} subtitle={`Tap ${variantTypeLabel(options).toLowerCase()} photo`} onClose={() => setOptions(null)}>
            <div className={compactPhotoTiles ? 'grid grid-cols-3 gap-2 sm:grid-cols-4' : 'grid gap-2'}>
              {rows.flatMap((variantItem) => {
                const extraUnits = activeSellingUnits(options, unitPolicyPos, variantItem.key);
                const unitChoices = [{ key: "", name: options.unit, conversion: 1000, price: variantItem.price ?? options.price }, ...extraUnits];
                const thumb = variantItem.images?.[0] || imageFor(options);
                return unitChoices.map((unitItem) => {
                  const avail = availableForUnit(options, variantItem.key, unitItem.key);
                  const unitPrice = unitItem.key ? unitItem.price : (variantItem.price ?? options.price);
                  if (compactPhotoTiles) {
                    return (
                      <button
                        key={variantItem.key + ":" + unitItem.key}
                        type="button"
                        className="secondary flex flex-col items-stretch gap-1 p-1.5 text-start"
                        disabled={!avail}
                        onClick={() => {
                          add(options, variantItem.key, unitItem.key);
                          setOptions(null);
                        }}
                      >
                        <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-line bg-white p-1">
                          <img src={thumb} alt={variantItem.name} className="size-full object-contain" />
                          <span className="absolute right-1 bottom-1 rounded bg-black/75 px-1 text-[10px] font-bold text-white tabular-nums">
                            {avail ? qty(avail) : 'Out'}
                          </span>
                        </div>
                        <strong className="truncate text-xs text-ink">{variantItem.name}</strong>
                        <span className="text-[11px] font-semibold text-accent tabular-nums">{format(unitPrice)}</span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={variantItem.key + ":" + unitItem.key}
                      className="secondary flex items-center justify-between gap-3 p-2.5 text-start"
                      disabled={!avail}
                      onClick={() => {
                        add(options, variantItem.key, unitItem.key);
                        setOptions(null);
                      }}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <img src={thumb} alt="" className="size-10 shrink-0 rounded-lg border border-line bg-white object-contain p-0.5" />
                        <span className="min-w-0">
                          <strong className="flex items-center gap-1.5 text-sm">
                            {variantItem.color && <span className="size-3 rounded-full border border-black/15" style={{ background: variantItem.color }} />}
                            <span className="truncate">{variantItem.name}</span>
                          </strong>
                          <small className="block text-xs text-muted">
                            {variantItem.sku ? `${variantItem.sku} · ` : ''}
                            {unitItem.key ? `${unitItem.name} (${unitItem.conversion / 1000} ${options.unit})` : options.unit}
                            {' · '}{avail ? `${qty(avail)} available` : 'Out of stock'}
                          </small>
                        </span>
                      </span>
                      <strong className="shrink-0 tabular-nums">{format(unitPrice)}</strong>
                    </button>
                  );
                });
              })}
            </div>
          </Dialog>
        );
      })()}
      {showRequests && <ShoppingRequests initialCode={incoming||''} mode={showRequests} cartBusy={cart.length>0} accept={accept} store={store} onClose={()=>{setShowRequests('');setParams({});}}/>}
    </Page>
  );
}
export function Receipt({id,onClose,paymentSuccess=false,sharing=false,printOnOpen=false}) {
  const compact = useCompactAdmin();
  const { data: sessionUser } = useSession();
  const query = useAdmin("receipt", "/admin/sales/" + id);
  const canCollapse=paymentSuccess||sharing;
  const [viewBill,setViewBill]=useState(null);
  const [viewMode,setViewMode]=useState('current');
  const [editingSale,setEditingSale]=useState(null);
  const paper=useRef(null);
  const ready=query.isSuccess;
  useEffect(()=>{
    if(!printOnOpen||!ready)return;
    const frame=requestAnimationFrame(()=>printDocument(paper.current));
    return ()=>cancelAnimationFrame(frame);
  },[printOnOpen,ready]);
  const canEditPermission=["Owner","Admin"].includes(sessionUser?.role)||(sessionUser?.role==="Cashier"&&sessionUser?.permissions?.returns===true);
  return (
    <Dialog title={paymentSuccess?'Payment successful':sharing?'Share invoice':'Sale receipt'} wide fixedHeader fullscreenMobile={compact} className={compact ? 'admin-sheet receipt-sheet' : 'receipt-dialog'} onClose={onClose}>
      <Data query={query} loading="receipt">
        {(sale) => {
          const format = (value) => price(value, sale.invoice.currency);
          const hasRevisions=Boolean(sale.revisions?.length && sale.originalBill);
          const showingOriginal=hasRevisions && viewMode==='original';
          const doc=showingOriginal
            ? {...sale,...sale.originalBill,items:sale.originalBill.items||[],createdAt:sale.originalBill.capturedAt||sale.createdAt}
            : sale;
          const payments=(showingOriginal && sale.originalBill?.payments?.length ? sale.originalBill.payments : sale.payments.filter(payment=>payment.type==='sale'));
          const recorded=payments.reduce((sum,payment)=>sum+payment.amount,0);
          const paymentStatus=doc.total===0?(hasRevisions?'Updated · Cancelled':'No payment due')
            :payments.some(payment=>payment.method==='credit')?(hasRevisions&&!showingOriginal?'Customer credit recorded (Updated)':'Customer credit recorded')
            :recorded>=doc.total?(hasRevisions&&!showingOriginal?'Paid (Updated)':'Paid'):'Payment recorded';
          const manual=sale.delivery?.mode==='free';
          const canEditHere=canEditPermission && (sale.editable ?? isSaleEditableClient(sale));
          const editLocked=canEditPermission && !canEditHere && (sale.items?.length > 0);
          const pdfVersion=sale.lastEditedAt||sale.revisions?.length||'';
          const actions=<>
            <a className="secondary" href={invoicePdfPath(id,pdfVersion)}><Download size={17}/> Download PDF</a>
            <button type="button" className="secondary" onClick={()=>printDocument(paper.current)}><Printer size={17}/> Print Invoice</button>
            {canEditHere && (
              <button type="button" className="secondary" onClick={()=>setEditingSale(sale)} title={formatEditWindowLeft(sale)}>
                <Pencil size={16}/> Edit bill
              </button>
            )}
            {editLocked && (
              <button type="button" className="secondary opacity-65" disabled title="24-hour edit window has expired">
                <Lock size={16}/> Locked (24h expired)
              </button>
            )}
          </>;
          const controls=<>{actions}{paymentSuccess&&<button className="secondary" type="button" onClick={onClose}><Plus size={17}/>New bill</button>}</>;
          return (
            <>
              {manual&&<InvoiceSharing key={sale._id + ':' + pdfVersion} sale={sale} paymentSuccess={paymentSuccess}>{controls}</InvoiceSharing>}
              {!manual&&paymentSuccess&&<section className="admin-record mb-3"><div className="admin-record-summary"><strong>{sale.buyer?.name||'Walk-in Customer'}</strong><strong>{format(sale.total)}</strong><small>{sale.buyer?.mobile}</small><small>{sale.number}</small></div>
                <div className="admin-record-actions">{controls}</div>
              </section>}
              {!manual&&!paymentSuccess&&<div className="admin-record-actions mb-3 flex flex-wrap gap-2">{controls}</div>}
              {hasRevisions && (
                <div className="mb-3 grid gap-2 rounded-xl border border-line bg-soft/60 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-ink">
                      Completed {format(sale.originalBill.total)} → Updated {format(sale.total)} · {sale.revisions.length} {sale.revisions.length===1?'edit':'edits'}
                    </span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Switch bill version">
                      <button type="button" className={viewMode==='current'?'primary px-3 py-1.5 text-xs':'secondary px-3 py-1.5 text-xs'} onClick={()=>setViewMode('current')}>
                        Updated bill ({format(sale.total)})
                      </button>
                      <button type="button" className={viewMode==='original'?'primary px-3 py-1.5 text-xs':'secondary px-3 py-1.5 text-xs'} onClick={()=>setViewMode('original')}>
                        Completed bill ({format(sale.originalBill.total)})
                      </button>
                    </div>
                  </div>
                  <div className="grid gap-1 text-xs text-muted">
                    {sale.revisions.map((rev, idx) => (
                      <div key={rev._id || idx} className="rounded-lg border border-line/70 bg-card/70 px-2.5 py-2">
                        <strong className="text-ink">
                          {timestamp(rev.editedAt)} · Adjusted {format(rev.adjustmentAmount || 0)} via {(rev.refundMethod || 'adjustment').toUpperCase()}
                        </strong>
                        {rev.reason && <span className="block">Reason: {rev.reason}{rev.editedByName ? ` (${rev.editedByName})` : ''}</span>}
                        {(rev.removedItems || []).map((rm, rIdx) => {
                          const hasRmPack=rm.sellUnit&&rm.sellUnitName&&rm.conversion&&rm.conversion!==1000;
                          const rmQty=hasRmPack?`${qty(rm.removedSellQuantity??rm.removedQuantity)} ${rm.sellUnitName}`:`${qty(rm.removedQuantity)} ${rm.unit||''}`;
                          return (
                            <span key={rIdx} className="block text-danger">
                              • {rm.newQuantity===0?'Removed':'Reduced'}: {rm.name}{rm.variantName?` — ${rm.variantName}`:''} ({rmQty}) · -{format(rm.removedAmount || 0)}
                            </span>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {canCollapse&&<button type="button" className="secondary receipt-preview-toggle mb-2" aria-expanded={viewBill===true} onClick={()=>setViewBill(viewBill!==true)}><Eye size={17}/>{viewBill?'Hide bill':'View bill'}</button>}
              <article ref={paper} className={'receipt '+(canCollapse&&viewBill!==true?'receipt-preview-hidden':'')}>
                <h2 className="receipt-brand"><BrandLogo name={sale.invoice.name} variant="small"/></h2>
                {(sale.invoice.address||sale.invoice.phone)&&<p>{[sale.invoice.address,sale.invoice.phone].filter(Boolean).join(' · ')}</p>}
                {sale.invoice.taxEnabled && sale.invoice.taxId && (
                  <p>GSTIN {sale.invoice.taxId}</p>
                )}
                <p>
                  {sale.number} · {timestamp(doc.createdAt)}{showingOriginal?' · ORIGINAL COMPLETED BILL':hasRevisions?` · UPDATED ${timestamp(sale.lastEditedAt)}`:''}
                </p>
                <p><span className="status">{paymentStatus}</span></p>
                {doc.items.length ? (
                  <Table
                    rows={doc.items}
                    columns={[
                      [
                        "Item",
                        (row) =>
                          [row.name, row.variantName || row.variant].filter(Boolean).join(" — ")
                          + (row.variantSku ? " (" + row.variantSku + ")" : "")
                          + (row.appliedOffer ? " · " + row.appliedOffer : ""),
                      ],
                      ["Quantity", (row) => row.sellUnit && row.sellUnitName && row.conversion && row.conversion !== 1000 ? `${qty(row.sellQuantity ?? row.quantity)} ${row.sellUnitName} (${qty(row.quantity)} ${row.unit})` : `${qty(row.quantity)} ${row.unit}`],
                      ["Selling price", (row) => format(row.sellingPrice ?? row.unitPrice)],
                      ["MRP",row=>row.originalUnit>(row.sellingPrice??row.unitPrice)?format(row.originalUnit):"—"],
                      ["Savings / discounts", (row) => format(Math.max(row.discount,row.customerSavings||0))],
                      ...(sale.invoice.taxEnabled
                        ? [["GST", (row) => format(row.tax)]]
                        : []),
                      ["Total", (row) => format(row.net + row.tax)],
                    ]}
                  />
                ) : (
                  <p className="muted my-3">All items were removed from this bill during post-billing update.</p>
                )}
                <div className="bill-totals">
                  <span>
                    Total base quantity <strong>{doc.items.reduce((sum, item) => sum + item.quantity, 0) / 1000}</strong>
                  </span>
                  <span>
                    Net sales <strong>{format(doc.net)}</strong>
                  </span>
                  {sale.invoice.taxEnabled && (
                    <span>
                      GST <strong>{format(doc.tax)}</strong>
                    </span>
                  )}
                  <span className="grand-total">
                    {showingOriginal ? 'Completed bill total' : hasRevisions ? 'Updated invoice total' : 'Invoice total'} <strong>{format(doc.total)}</strong>
                  </span>
                  {!showingOriginal && sale.refunds.map((refund) => (
                    <span key={refund._id}>
                      {timestamp(refund.at)} · Refund{" "}
                      <strong>{format(refund.net + refund.tax)}</strong>
                    </span>
                  ))}
                </div>
                {payments.map((payment, pIdx) => (
                    <p key={payment._id || pIdx}>
                      Recorded {payment.method.toUpperCase()}{" "}
                      {format(payment.amount)} {payment.reference}
                    </p>
                  ))}
                <p>{sale.invoice.footer}</p>
              </article>
              {!manual&&!paymentSuccess&&<div className="dialog-actions">{actions}</div>}
              {editingSale && (
                <EditBillModal
                  sale={editingSale}
                  onClose={() => setEditingSale(null)}
                  onSaved={() => {
                    setViewMode('current');
                    query.refetch();
                  }}
                />
              )}
            </>
          );
        }}
      </Data>
    </Dialog>
  );
}
export function Sales({ store, user }) {
  const compact=useCompactAdmin();
  const [params]=useSearchParams();
  const invoice=params.get('invoice');
  const [page, setPage] = useState(1);
  const [number, setNumber] = useState(invoice||'');
  const [filter, setFilter] = useState(invoice||'');
  useEffect(()=>{if(invoice){setNumber(invoice);setFilter(invoice);setPage(1);}},[invoice]);
  const [receipt, setReceipt] = useState(null);
  const [refund, setRefund] = useState(null);
  const [editing, setEditing] = useState(null);
  const query = useAdmin(
    "sales",
    "/admin/sales?" + parameters({ page, number: filter, limit: 25 }),true,10000,
  );
  const canRefund=["Owner","Admin"].includes(user.role)||user.role==="Cashier"&&user.permissions?.returns===true;
  const refunded=row=>row.refunds.reduce((sum,item)=>sum+item.net+item.tax,0);
  const currency=row=>row.invoice?.currency||store.currency;
  const canReturn=row=>canRefund&&row.items.some(item=>item.quantity>item.returned);
  const canEditSale=row=>canRefund&&(row.editable??isSaleEditableClient(row));
  const invoiceActions=row=><div className="invoice-actions" role="group" aria-label="Invoice actions">
    <button type="button" className="invoice-icon" title="View invoice" aria-label="View invoice" onClick={()=>setReceipt({id:row._id})}>
      <Eye size={17} aria-hidden="true"/>
    </button>
    <a className="invoice-icon" title="Download PDF" aria-label="Download PDF" href={invoicePdfPath(row._id,row.lastEditedAt||'')}>
      <Download size={17} aria-hidden="true"/>
    </a>
    <button type="button" className="invoice-icon" title="Print bill" aria-label="Print bill" onClick={()=>setReceipt({id:row._id,printOnOpen:true})}>
      <Printer size={17} aria-hidden="true"/>
    </button>
    <DeliveryActions sale={row} onShare={()=>setReceipt({id:row._id,sharing:true})}/>
    {canEditSale(row)?<button type="button" className="invoice-icon" title={`Edit bill (${formatEditWindowLeft(row)})`} aria-label="Edit bill" onClick={()=>setEditing(row)}>
      <Pencil size={17} aria-hidden="true"/>
    </button>:(canRefund&&row.items?.length>0&&<button type="button" className="invoice-icon opacity-55" disabled title="Locked: 24-hour edit window expired" aria-label="Bill editing locked">
      <Lock size={16} aria-hidden="true"/>
    </button>)}
    {canReturn(row)&&<button type="button" className="invoice-icon danger" title="Return" aria-label="Return" onClick={()=>setRefund(row)}>
      <RotateCcw size={17} aria-hidden="true"/>
    </button>}
  </div>;
  return (
    <Page
      title="Sales & returns"
    >
      <Panel
        title="Sales history"
        aside={
          <form
            className="search small-search"
            onSubmit={(event) => {
              event.preventDefault();
              setFilter(number.trim());
              setPage(1);
            }}
          >
            <Search size={17} />
            <input
              aria-label="Invoice or mobile number"
              data-guide="sales-search"
              value={number}
              onChange={(event) => {
                const next = event.target.value;
                setNumber(next);
                if (!next.trim()) {
                  setFilter('');
                  setPage(1);
                }
              }}
              placeholder="Invoice no., mobile or name"
            />
            {number && (
              <button
                type="button"
                className="icon-button size-7"
                aria-label="Clear search"
                onClick={() => {
                  setNumber('');
                  setFilter('');
                  setPage(1);
                }}
              >
                <X size={14} />
              </button>
            )}
            <button className="text-button">Find</button>
          </form>
        }
      >
        <Data query={query} loading="sales">
          {(data) => (
            <>
              {(!compact||!data.items.length)?<Table
                rows={data.items}
                empty="No sales found"
                columns={[
                  ["Invoice", row => <div><strong>{row.number}</strong>{row.revisions?.length > 0 && <small className="block text-accent">Updated · Orig {price(row.originalBill?.total ?? row.total, currency(row))}</small>}</div>],
                  ["Date", (row) => timestamp(row.createdAt)],
                  ['Customer',row=><div>{row.buyer?.name||'Walk-in Customer'}{row.buyer?.mobile&&<small className="block text-muted">{row.buyer.mobile}</small>}</div>],
                  ['WhatsApp',row=><DeliveryStatus sale={row}/>],
                  ["Total", (row) => price(row.total, currency(row))],
                  ["Refunded", (row) => price(refunded(row),currency(row))],
                  ['',invoiceActions],
                ]}
              />:<div className="admin-responsive-cards" role="table" aria-label="Sales history">
                <div className="admin-card-list md:grid-cols-2" role="rowgroup">{data.items.map(row=><div className="admin-record" key={row._id} role="row">
                  <div role="cell">
                    <div className="admin-record-summary">
                      <strong>{row.number}</strong><strong>{price(row.total,currency(row))}</strong>
                      <span>{row.buyer?.name||'Walk-in Customer'}{row.buyer?.mobile ? ' · ' + row.buyer.mobile : ''}</span>
                      {row.revisions?.length>0&&<small className="text-accent">Updated · Orig {price(row.originalBill?.total??row.total,currency(row))}</small>}
                      {refunded(row)>0&&<small>Refunded {price(refunded(row),currency(row))}</small>}
                      <small className="col-span-2">{timestamp(row.createdAt)}</small>
                    </div>
                    <DeliveryStatus sale={row}/>
                  </div>
                  <div role="cell">{invoiceActions(row)}</div>
                </div>)}</div>
              </div>}
              <Pager
                page={page}
                pages={Math.ceil(data.total / 25)}
                onPage={setPage}
              />
            </>
          )}
        </Data>
      </Panel>
      {receipt && <Receipt {...receipt} onClose={() => setReceipt(null)} />}
      {refund && <Refund sale={refund} onClose={() => setRefund(null)} />}
      {editing && <EditBillModal sale={editing} onClose={() => setEditing(null)} onSaved={() => query.refetch()} />}
    </Page>
  );
}
function Refund({ sale, onClose }) {
  const last = useRef(null);
  const action = useAction();
  return (
    <ModalForm
      fullscreenMobile
      subtitle={sale.buyer?.name || "Process return or refund"}
      title={"Return · " + sale.number}
      wide
      onClose={onClose}
      button="Record return & refund"
      onSubmit={(values) => {
        const items = sale.items
          .map((_, index) => ({
            index,
            quantity: milli(values["item" + index] || 0),
          }))
          .filter((row) => row.quantity > 0);
        if (!items.length)
          throw new Error("Enter a quantity for at least one item.");
        const body = { items, method: values.method, reason: values.reason };
        const payload = JSON.stringify(body);
        if (last.current?.payload !== payload)
          last.current = { payload, key: uuid() };
        return action(
          () =>
            send("/admin/sales/" + sale._id + "/refunds", {
              ...body,
              key: last.current.key,
            }),
          "Refund recorded",
        );
      }}
    >
      <p>
        Returned stock is restored to its original batch. Record damaged goods
        separately in Inventory.
      </p>
      <button type="button" className="secondary justify-self-start" onClick={event=>{
        const fields=event.currentTarget.form.elements;
        sale.items.forEach((item,index)=>{
          const input=fields.namedItem("item"+index);
          if(input)input.value=qty(item.quantity-item.returned);
        });
      }}>Select all remaining items</button>
      {sale.items.map(
        (item, index) =>
          item.quantity > item.returned && (
            <Field
              placeholder="1"
              key={index}
              label={
                item.name + " · up to " + qty(item.quantity - item.returned)
              }
              name={"item" + index}
              type="number"
              min="0"
              step={unitStep(item.unit)}
              max={qty(item.quantity - item.returned)}
            />
          ),
      )}
      <Field label="Refund method">
        <Select name="method">{allowedMethods(!!sale.customer)}</Select>
      </Field>
      <p className="muted">Record cash, card or UPI refunds here after issuing them at the counter.</p>
      <Field label="Reason">
        <textarea placeholder="Product damaged or incorrect item" name="reason" required />
      </Field>
    </ModalForm>
  );
}
export function Cash({ store }) {
  const [date, setDate] = useState(today);
  const query = useAdmin(
    "cash",
    "/admin/cash?" + parameters({ from: date, to: date }),
  );
  return (
    <Page
      title="Daily cash"
      description="Review recorded cash movements for the selected store day."
    >
      <Panel
        title="Cash summary"
        aside={
          <Field
            label={<span className="sr-only">Cash summary date</span>}
            type="date"
            hint="10 Dec 2026"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        }
      >
        <Data query={query} loading="metrics" loadingCount={6}>
          {(data) => (
            <div className="metric-grid">
              {[
                ["sales", "Cash sales"],
                ["collections", "Credit collections"],
                ["refunds", "Cash refunds"],
                ["supplier", "Supplier payments"],
                ["expenses", "Cash expenses"],
                ["net", "Net cash movement"],
              ]
                .filter(([key]) => key in data)
                .map(([key, label]) => (
                  <div className="metric" key={key}>
                    <span>{label}</span>
                    <strong>{price(data[key], store.currency)}</strong>
                  </div>
                ))}
            </div>
          )}
        </Data>
      </Panel>
    </Page>
  );
}
