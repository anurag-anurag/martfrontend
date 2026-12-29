import { useSearchParams } from 'react-router-dom';
import { useCallback, useEffect, useState } from "react";
import { Boxes, History, IndianRupee, PackageOpen, Plus, Search, TriangleAlert } from "lucide-react";
import { useQueryClient } from '@tanstack/react-query';
import { api, milli, moneyNumber, paise, parameters, price, qty, send } from "../../services/api.js";
import { isNativeAdmin } from '../../services/admin-native.js';
import { MobileInventory } from '../../components/admin/mobile-inventory.jsx';
import { InventoryProductSearch } from '../../components/admin/inventory-product-search.jsx';
import { InventoryTime, LatestStockMovement } from '../../components/admin/inventory-activity.jsx';
import { message } from "../../store/kiosk.js";
import { Field, useAction, useAdmin, Select } from "../../components/ui/index.jsx";
import {
  Data,
  ModalForm,
  Page,
  Panel,
  Table,
  day,
  selectName,
  status,
} from "../../components/admin/shared.jsx";

function ProductPick({ products, value, onChange, variant, onVariant, showVariantPicker = true }) {
  const product = products.find((row) => row._id === value);
  return (
    <>
      <Field label="Product">
        <Select
          required
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            onVariant("");
          }}
        >
          <option value="">Choose product…</option>
          {products.map((row) => (
            <option key={row._id} value={row._id}>
              {row.name} · {row.sku}
            </option>
          ))}
        </Select>
      </Field>
      {showVariantPicker && product?.variants.filter(v => !v.archived).length > 0 && (
        <Field label="Variant">
          <Select
            value={variant}
            onChange={(event) => onVariant(event.target.value)}
          >
            <option value="">Unallocated base stock ({qty(product.stock?.base || 0)} {product.unit})</option>
            {product.variants.filter(v => !v.archived).map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}{item.sku ? ` · ${item.sku}` : ''} ({qty(product.stock?.[item.key] || 0)} {product.unit})
              </option>
            ))}
          </Select>
        </Field>
      )}
    </>
  );
}
function useProductChoices(search) {
  return useAdmin(
    "stock-products",
    "/admin/products?" + parameters({ q: search, limit: 100 }),
  );
}
export function Inventory({ store } = {}) {
  const native=isNativeAdmin();
  const [params,setParams]=useSearchParams();
  const linked=params.get('product')||'';
  const [filter, setFilter] = useState(linked);
  const [edit, setEdit] = useState(false);
  const [openPackModal, setOpenPackModal] = useState(false);
  const [tab, setTab] = useState(!native&&linked?"reorder":"batches");
  const [pickedProduct, setPickedProduct] = useState(null);
  const selectProduct = useCallback(row => {
    setPickedProduct(row);
    setFilter(row?._id || '');
  }, []);
  useEffect(()=>{
    if(native&&linked) { setFilter(linked); setTab('batches'); }
  },[native,linked]);
  const query = useAdmin(
    "inventory",
    "/admin/inventory?" + parameters({ product: filter }),
  );
  const productChoices = useProductChoices("");
  const catalogueProducts = productChoices.data?.items || [];
  const listedProduct = catalogueProducts.find(row => row._id === filter);
  const productDetails = useAdmin('inventory-selected-product', '/admin/products/item/' + filter, Boolean(filter && !listedProduct));
  const selected = listedProduct || productDetails.data || (pickedProduct?._id === filter ? pickedProduct : null);
  const products = selected && !catalogueProducts.some(row => row._id === selected._id) ? [...catalogueProducts,selected] : catalogueProducts;
  const hasSealedProducts = products.some(row => row.multiUnitEnabled && row.sealedPackTracking && row.sellingUnits?.some(u => u.active !== false));
  const initial=native?filter:linked||filter;
  const forms=<>
    {(edit||params.get('action')==='update')&&<StockForm key={initial} initial={initial} currency={store?.currency} onClose={()=>{
      setEdit(false);
      if(params.has('action')) {
        const next=new URLSearchParams(params);
        next.delete('action');
        setParams(next,{replace:true});
      }
    }}/>}
    {openPackModal && <OpenPackForm products={products} initial={filter} onClose={() => setOpenPackModal(false)} />}
  </>;
  if(native)return <MobileInventory query={query} products={products} selected={selected} trackedTotal={productChoices.data?.total}
    filter={filter} onSelectProduct={selectProduct} tab={tab} onTab={setTab} currency={store?.currency}
    onStock={id=>{if(id)setFilter(id);setEdit(true);}} onPack={()=>setOpenPackModal(true)} forms={forms}/>;
  return (
    <Page
      title="Inventory"
      description="Review batch stock, record adjustments, and spot items that need reordering."
      actions={
        <div className="flex flex-wrap gap-2">
          {hasSealedProducts && (
            <button type="button" className="secondary" onClick={() => setOpenPackModal(true)}>
              <PackageOpen size={17} /> Open pack
            </button>
          )}
          <button className="primary" onClick={() => setEdit(true)}>
            <Boxes size={17} /> Update stock
          </button>
        </div>
      }
    >
      <Panel
        title="Inventory activity"
        className="admin-inventory-activity"
        aside={
          <div className="admin-inventory-filter-tools">
            <InventoryProductSearch filter={filter} onSelect={selectProduct} label={selected?.name}/>
            <Select
              aria-label="Filter inventory by product"
              value={filter}
              onChange={(event) => selectProduct(products.find(row => row._id === event.target.value) || null)}
            >
              <option value="">All products</option>
              {products.map((row) => (
                <option key={row._id} value={row._id}>
                  {row.name}
                </option>
              ))}
              {filter && !products.some((row) => row._id === filter) && (
                <option value={filter}>Selected product</option>
              )}
            </Select>
          </div>
        }
      >
        <div className="pills admin-pills">
          {[
            ["batches", "Check stock", Boxes],
            ["movements", "Stock history", History],
            ["reorder", "Reorder suggestions", TriangleAlert],
          ].map(([value, label, Icon]) => (
            <button
              key={value}
              className={tab === value ? "active" : ""}
              onClick={() => setTab(value)}
            >
              <Icon size={15}/> {label}
            </button>
          ))}
        </div>
        <Data query={query} loading="inventory">
          {(data) => (<>
            <LatestStockMovement movement={data.movements[0]} onShowHistory={() => setTab("movements")}/>
            <div className="adm-inventory-summary" aria-label="Stock health summary">
              <button type="button" className="adm-inventory-pill text-start" onClick={() => setTab("batches")}>
                <strong>{products.length}</strong>
                <span>Tracked items</span>
              </button>
              <button type="button" className="adm-inventory-pill text-start" onClick={() => setTab("reorder")}>
                <strong>{data.reorder.filter((r) => r.available > 0).length}</strong>
                <span>Low stock</span>
              </button>
              <button type="button" className="adm-inventory-pill text-start" onClick={() => setTab("reorder")}>
                <strong>{data.reorder.filter((r) => !r.available).length}</strong>
                <span>Out of stock</span>
              </button>
            </div>
            {tab === "batches" ? (<>
              {(() => {
                const variantProducts = products.filter(p => (!filter || p._id === filter) && p.variants?.some(v => !v.archived));
                if (!variantProducts.length) return null;
                return (
                  <div className="mb-4 grid gap-2.5">
                    <h3 className="text-sm font-semibold text-ink">Variant stock breakdown</h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {variantProducts.map(prod => (
                        <section key={prod._id} className="grid gap-2 rounded-xl border border-line bg-soft/60 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <strong className="block truncate text-sm text-ink">{prod.name}</strong>
                              <small className="text-xs text-muted">{prod.sku} · Total {qty(prod.available)} {prod.unit}</small>
                            </div>
                            <button type="button" className="secondary min-h-8 px-2.5 text-xs" onClick={() => { setFilter(prod._id); setEdit(true); }}>
                              Adjust
                            </button>
                          </div>
                          <ul className="grid gap-1.5">
                            {prod.variants.filter(v => !v.archived).map(v => {
                              const avail = qty(prod.stock?.[v.key] || 0);
                              return (
                                <li key={v.key} className="flex items-center justify-between gap-2 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs">
                                  <span className="flex min-w-0 items-center gap-2">
                                    {v.images?.[0] ? <img src={v.images[0]} alt="" className="size-7 shrink-0 rounded bg-white object-contain p-0.5"/>
                                      : v.color ? <span className="size-3.5 shrink-0 rounded-full border border-black/15" style={{ background: v.color }} /> : null}
                                    <span className="min-w-0">
                                      <span className="block truncate font-semibold text-ink">{v.name}</span>
                                      {v.sku && <span className="block font-mono text-[10px] text-muted">{v.sku}</span>}
                                    </span>
                                  </span>
                                  <span className={'font-bold tabular-nums ' + (avail <= 0 ? 'text-danger' : avail <= qty(prod.threshold || 5000) ? 'text-warning' : 'text-success')}>
                                    {avail <= 0 ? 'Out of stock' : `${avail} ${prod.unit}`}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        </section>
                      ))}
                    </div>
                  </div>
                );
              })()}
              <Table
                stackOnPhone
                rows={data.batches}
                columns={[
                  ["Product", (row) => selectName(row.product)],
                  ["Batch", "code"],
                  ["Variant", (row) => {
                    const matched = row.product?.variants?.find?.(v => v.key === row.variant)
                      || products.find(p => p._id === (row.product?._id || row.product))?.variants?.find(v => v.key === row.variant);
                    return matched ? `${matched.name}${matched.sku ? ` (${matched.sku})` : ''}` : (row.variant || "Standard");
                  }],
                  ["MRP", (row) => {
                    const batchMrp = row.mrp || row.product?.mrp;
                    return batchMrp ? price(batchMrp, store?.currency) : "—";
                  }],
                  ["Quantity", (row) => qty(row.quantity) + (row.packs?.length ? " (" + row.packs.map(p => `${p.count} ${p.unitKey}`).join(", ") + ")" : "")],
                  ["Batch updated", (row) => <InventoryTime value={row.updatedAt || row.createdAt}/>],
                  ["Manufactured", (row) => day(row.manufacturedAt)],
                  [
                    "Expiry",
                    (row) =>
                      day(new Date(new Date(row.expiresAt).getTime() - 1)) ===
                        "—" || !row.expiresAt
                        ? null
                        : new Date(new Date(row.expiresAt).getTime() - 1)
                            .toISOString()
                            .slice(0, 10),
                  ],
                ]}
              />
            </>) : tab === "movements" ? (
              <Table
                stackOnPhone
                rows={data.movements}
                columns={[
                  ["Date & time", (row) => <InventoryTime value={row.createdAt}/>],
                  ["Product", (row) => selectName(row.product)],
                  ["Type", "type"],
                  [
                    "Change",
                    (row) => (row.delta > 0 ? "+" : "") + qty(row.delta),
                  ],
                  ["After movement", (row) => qty(row.quantityAfter)],
                  ["Reason", (row) => row.reason || row.reference || "—"],
                ]}
              />
            ) : (
              <Table
                stackOnPhone
                rows={data.reorder}
                columns={[
                  ["Product", "name"],
                  ["SKU", "sku"],
                  ["Available", (row) => qty(row.available)],
                  ["Threshold", (row) => qty(row.threshold)],
                  ["Stock status",row=><span className={'showroom-stock '+(row.available?'stock-warning':'stock-unavailable')}>{row.available?'Low stock':'Out of stock'}</span>],
                  [
                    "Suggested order",
                    (row) => qty(row.suggested) + " " + row.unit,
                  ],
                ]}
              />
            )}
          </>)}
        </Data>
      </Panel>
      {forms}
    </Page>
  );
}
function OpenPackForm({ products, initial, onClose }) {
  const action = useAction();
  const native=isNativeAdmin();
  const hasPacks=row=>row.multiUnitEnabled&&row.sealedPackTracking&&row.sellingUnits?.some(unit=>unit.active!==false);
  const sealedProducts = products.filter(hasPacks);
  const [productId, setProductId] = useState(native&&initial?initial:sealedProducts.some(p => p._id === initial) ? initial : (sealedProducts[0]?._id || ''));
  const [search,setSearch]=useState('');
  const [term,setTerm]=useState('');
  const matched=useAdmin('sealed-product-search','/admin/products?'+parameters({q:term,limit:40}),native&&Boolean(term));
  const selected=useAdmin('sealed-product','/admin/products/item/'+productId,native&&Boolean(productId)&&!sealedProducts.some(row=>row._id===productId));
  useEffect(()=>{
    if(!native)return;
    const timer=window.setTimeout(()=>setTerm(search.trim()),200);
    return ()=>window.clearTimeout(timer);
  },[native,search]);
  const matching=term?(matched.data?.items||[]).filter(hasPacks):sealedProducts;
  const candidate=matching.find(row=>row._id===productId)||sealedProducts.find(row=>row._id===productId)||selected.data;
  const current=candidate&&hasPacks(candidate)?candidate:undefined;
  const choices=current&&!matching.some(row=>row._id===current._id)?[current,...matching]:matching;
  const units = (current?.sellingUnits || []).filter(u => u.active !== false);
  const [unitKey, setUnitKey] = useState(units[0]?.key || '');
  const activeUnitKey = units.some(u => u.key === unitKey) ? unitKey : (units[0]?.key || '');
  const availPacks = current?.packStock?.base?.packs?.[activeUnitKey] || 0;
  return (
    <ModalForm
      compact
      fullscreenMobile
      subtitle="Convert sealed packs into loose stock"
      title="Open sealed pack into loose units"
      button="Open pack"
      onClose={onClose}
      onSubmit={values =>
        action(
          () => send('/admin/inventory/open-pack', {
            product: productId,
            variant: '',
            unitKey: activeUnitKey,
            count: Number(values.count),
            reason: values.reason || undefined,
          }),
          'Sealed pack opened into loose inventory',
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {native&&<Field label="Find sealed product"><input type="search" placeholder="Name, SKU or barcode" maxLength={140} value={search} onChange={event=>setSearch(event.target.value)}/></Field>}
        <Field label="Product">
          <Select value={productId} required onChange={e => { setProductId(e.target.value); setUnitKey(''); }}>
            {native&&<option value="">Choose a sealed product</option>}
            {choices.map(p => <option key={p._id} value={p._id}>{p.name} · {p.sku}</option>)}
          </Select>
        </Field>
        <Field label="Pack unit">
          <Select value={activeUnitKey} required onChange={e => setUnitKey(e.target.value)}>
            {units.map(u => <option key={u.key} value={u.key}>{u.name} ({u.conversion / 1000} {current.unit}) · {current.packStock?.base?.packs?.[u.key] || 0} sealed</option>)}
          </Select>
        </Field>
        <Field placeholder="1" label={`Packs to open (max ${availPacks})`} name="count" type="number" min="1" max={Math.max(1, availPacks)} step="1" required defaultValue="1" />
        <Field label="Reason (optional)" name="reason" placeholder="Opened for loose retail sale" />
      </div>
    </ModalForm>
  );
}
const normalizeSearchToken = (value = "") => String(value || "").replace(/[\s\-_]+/g, "").toUpperCase();

function pickBestProductMatch(rows = [], rawQuery = "") {
  const term = String(rawQuery || "").trim();
  if (!term || !rows.length) return { match: null, variantKey: "" };
  const compact = normalizeSearchToken(term);
  const exactVariant = rows
    .map((row) => ({
      row,
      variant: (row.variants || []).find(
        (v) =>
          !v.archived &&
          v.active !== false &&
          (normalizeSearchToken(v.sku) === compact || normalizeSearchToken(v.barcode) === compact),
      ),
    }))
    .find((entry) => entry.variant);
  if (exactVariant) return { match: exactVariant.row, variantKey: exactVariant.variant.key };
  const exactParent = rows.find(
    (row) =>
      normalizeSearchToken(row.sku) === compact ||
      normalizeSearchToken(row.barcode) === compact ||
      (row.scanCodes || []).some((code) => normalizeSearchToken(code) === compact),
  );
  if (exactParent) return { match: exactParent, variantKey: "" };
  return { match: rows[0], variantKey: "" };
}

export function StockForm({ initial, initialRecord, currency = "INR", onClose }) {
  const queryClient = useQueryClient();
  const action = useAction();
  const [search, setSearch] = useState("");
  const [manualResults, setManualResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchNote, setSearchNote] = useState("");
  const [product, setProduct] = useState(initial || "");
  const [variant, setVariant] = useState("");
  const [sellUnit, setSellUnit] = useState("");
  const [qtyInput, setQtyInput] = useState("");
  const [type, setType] = useState("stock-in");
  const [direction, setDirection] = useState("in");
  const [batchMrpInput, setBatchMrpInput] = useState("");
  const [batchPriceInput, setBatchPriceInput] = useState("");
  const [mrpAction, setMrpAction] = useState("fifo-new");
  const [syncingMrp, setSyncingMrp] = useState(false);
  const [updateAllVariants, setUpdateAllVariants] = useState(true);
  const [bulkMode, setBulkMode] = useState("set");
  const [convertBase, setConvertBase] = useState(false);
  const [variantInputs, setVariantInputs] = useState({});

  const choicesQuery = useProductChoices(search.trim());
  const choices = choicesQuery.data?.items || [];
  const mergedChoices = Array.from(
    new Map([...manualResults, ...choices].map((row) => [row._id, row])).values(),
  );
  const loaded = mergedChoices.some((row) => row._id === product);
  const selected = useAdmin("stock-product", "/admin/products/item/" + product, !!product && !loaded && product !== initialRecord?._id);
  const current = product === initialRecord?._id ? initialRecord : (mergedChoices.find((row) => row._id === product) || selected.data);
  const products = current && !loaded ? [current, ...mergedChoices] : mergedChoices;
  const available = useAdmin(
    "inventory",
    "/admin/inventory?product=" + product,
    !!product,
  );
  const inbound =
    type === "stock-in" ||
    type === "opening" ||
    (type === "adjustment" && direction === "in");
  const activeVariants = (current?.variants || []).filter((v) => !v.archived && v.active !== false);
  const hasVariants = activeVariants.length > 0;
  const isAllVariantsMode = hasVariants && updateAllVariants;
  const baseBatchQty = (available.data?.batches || [])
    .filter((row) => !(row.variant || "") && row.quantity > 0)
    .reduce((sum, row) => sum + (row.quantity || 0), 0);
  const effectiveBaseQty = Math.max(baseBatchQty, current?.stock?.base || 0);

  const variantAvailableBase = (key = "") => {
    const batchSum = (available.data?.batches || [])
      .filter((row) => (row.variant || "") === (key || "") && row.quantity > 0)
      .reduce((sum, row) => sum + (row.quantity || 0), 0);
    return available.data?.batches ? batchSum : (key ? (current?.stock?.[key] || 0) : (current?.stock?.base || 0));
  };

  useEffect(() => {
    if (!current?._id) return;
    const vars = (current.variants || []).filter((v) => !v.archived && v.active !== false);
    if (!vars.length) {
      setVariantInputs({});
      setConvertBase(false);
      return;
    }
    const next = {};
    let allVarsZero = true;
    for (const v of vars) {
      const qVal = current.stock?.[v.key] || 0;
      if (qVal > 0) allVarsZero = false;
      next[v.key] = bulkMode === "set" ? String(qty(qVal)) : "";
    }
    setVariantInputs(next);
    setConvertBase((current.stock?.base || 0) > 0 && allVarsZero);
  }, [current?._id, available.dataUpdatedAt, bulkMode]);

  const currentVariantObj = variant ? (current?.variants || []).find((v) => v.key === variant && !v.archived) : null;
  const oldMrp = (currentVariantObj?.mrp ?? current?.mrp ?? current?.price) || 0;
  const oldPrice = (currentVariantObj?.price ?? current?.price) || 0;
  const pendingMrpInfo = variant ? current?.mrpUpdateByVariant?.[variant] : current?.mrpUpdate;
  const enteredBatchMrp = batchMrpInput !== "" ? paise(batchMrpInput) : undefined;
  const enteredBatchPrice = batchPriceInput !== "" ? paise(batchPriceInput) : undefined;
  const hasMrpDiff = Boolean(
    (inbound || isAllVariantsMode) &&
      current &&
      ((enteredBatchMrp !== undefined && enteredBatchMrp > 0 && enteredBatchMrp !== oldMrp) ||
        (enteredBatchPrice !== undefined && enteredBatchPrice !== oldPrice)),
  );
  const unitOptions = current?.multiUnitEnabled ? (current.sellingUnits || []).filter((u) => u.active !== false) : [];
  const chosenUnit = unitOptions.find((u) => u.key === sellUnit);
  const availableBase = variantAvailableBase(variant);
  const availableQty = chosenUnit
    ? product && chosenUnit.conversion > 0
      ? Math.floor(availableBase / chosenUnit.conversion)
      : 0
    : qty(availableBase);

  const selectMatchedProduct = (match, variantKey = "") => {
    if (!match) return;
    setProduct(match._id);
    setVariant(variantKey);
    if (variantKey) setUpdateAllVariants(false);
    else setUpdateAllVariants(true);
    setSellUnit("");
    setBatchMrpInput("");
    setBatchPriceInput("");
    setMrpAction("fifo-new");
  };

  useEffect(() => {
    const trimmed = search.trim();
    if (!trimmed || !choices.length) return;
    const compact = normalizeSearchToken(trimmed);
    const exactHit = choices.some(
      (row) =>
        normalizeSearchToken(row.sku) === compact ||
        normalizeSearchToken(row.barcode) === compact ||
        (row.scanCodes || []).some((c) => normalizeSearchToken(c) === compact) ||
        (row.variants || []).some(
          (v) => !v.archived && (normalizeSearchToken(v.sku) === compact || normalizeSearchToken(v.barcode) === compact),
        ),
    );
    if (exactHit || (choices.length === 1 && trimmed.length >= 2)) {
      const { match, variantKey } = pickBestProductMatch(choices, trimmed);
      if (match && (match._id !== product || variantKey !== variant)) {
        selectMatchedProduct(match, variantKey);
        setSearchNote(`Selected: ${match.name}${match.sku ? ` · ${match.sku}` : ""}`);
      }
    }
  }, [search, choices]);

  const handleProductSearch = async () => {
    const term = search.trim();
    if (!term) {
      setSearchNote("Enter a product name, SKU, or barcode to search.");
      return;
    }
    setSearching(true);
    setSearchNote("");
    try {
      const res = await api("/admin/products?" + parameters({ q: term, limit: 50 }));
      let rows = res?.items || [];
      let scannedVar = "";
      if (!rows.length) {
        try {
          const scanned = await api("/admin/products/scan/" + encodeURIComponent(term.replace(/\s+/g, "")));
          if (scanned?._id) {
            rows = [scanned];
            scannedVar = scanned.scannedVariant || "";
          }
        } catch {
          /* Ignore scan fallback 404 */
        }
      }
      if (!rows.length) {
        setSearchNote(`No product found for "${term}".`);
        message(`No product found for "${term}"`, "error");
        return;
      }
      setManualResults(rows);
      const { match, variantKey } = pickBestProductMatch(rows, term);
      const chosen = match || rows[0];
      selectMatchedProduct(chosen, variantKey || scannedVar);
      setSearchNote(`Selected: ${chosen.name}${chosen.sku ? ` · ${chosen.sku}` : ""}`);
    } catch (error) {
      setSearchNote(error.message || "Search failed.");
      message(error.message || "Search failed", "error");
    } finally {
      setSearching(false);
    }
  };

  const applyOldMrpToNewStock = () => {
    if (!oldMrp && !oldPrice) return;
    setBatchMrpInput(oldMrp ? moneyNumber(oldMrp) : "");
    setBatchPriceInput(oldPrice ? moneyNumber(oldPrice) : "");
    setMrpAction("keep-old");
    message(`Using old MRP ${price(oldMrp || oldPrice, currency)} for new stock`, "information");
  };

  const unifyBatchesToMrp = async (targetMrp, targetPrice, notice) => {
    if (!current || !targetMrp) return;
    setSyncingMrp(true);
    try {
      await send("/admin/inventory/apply-mrp", {
        product: current._id,
        variant: variant || "",
        mrp: targetMrp,
        ...(targetPrice !== undefined ? { price: targetPrice } : {}),
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin"] }),
        available.refetch(),
      ]);
      message(notice || "Product & batch MRP updated");
    } catch (error) {
      message(error.message || "Could not update MRP", "error");
    } finally {
      setSyncingMrp(false);
    }
  };

  return (
    <ModalForm
      compact
      fullscreenMobile
      subtitle={current ? current.name : "Adjust stock batch or movement"}
      title="Record stock movement"
      onClose={onClose}
      onSubmit={(values) =>
        action(
          async () => {
            if (isAllVariantsMode) {
              const entries = activeVariants.map((v) => {
                const rawVal = variantInputs[v.key];
                const parsedQty = rawVal === "" || rawVal == null
                  ? (bulkMode === "set" ? variantAvailableBase(v.key) : 0)
                  : milli(rawVal);
                return {
                  variant: v.key,
                  quantity: parsedQty,
                  ...(enteredBatchMrp !== undefined ? { batchMrp: enteredBatchMrp } : {}),
                  ...(enteredBatchPrice !== undefined ? { batchPrice: enteredBatchPrice } : {}),
                };
              });
              const res = await send("/admin/inventory/bulk-variants", {
                product,
                mode: bulkMode,
                convertBase: convertBase && effectiveBaseQty > 0,
                entries,
                ...(enteredBatchMrp !== undefined || enteredBatchPrice !== undefined || mrpAction === "keep-old" ? { mrpAction } : {}),
                ...(values.batch ? { batch: values.batch } : {}),
                ...(values.manufacturedAt ? { manufacturedAt: values.manufacturedAt } : {}),
                ...(values.expiresAt ? { expiresAt: values.expiresAt } : {}),
              });
              if (res?.mrpNotices?.length) {
                const first = res.mrpNotices[0];
                message(
                  `Updated variants & MRP: ${price(first.oldMrp, currency)} → ${price(first.newMrp, currency)}`,
                  "information",
                );
              }
              return res;
            }
            const res = await send("/admin/inventory/movement", {
              product,
              variant,
              sellUnit: chosenUnit ? chosenUnit.key : "",
              type,
              direction,
              quantity: milli(qtyInput),
              batchId: values.batchId || undefined,
              unitCost: values.unitCost ? paise(values.unitCost) : undefined,
              batch: values.batch || undefined,
              manufacturedAt: values.manufacturedAt || undefined,
              expiresAt: values.expiresAt || undefined,
              ...(inbound && enteredBatchMrp !== undefined ? { batchMrp: enteredBatchMrp } : {}),
              ...(inbound && enteredBatchPrice !== undefined ? { batchPrice: enteredBatchPrice } : {}),
              ...(inbound && (enteredBatchMrp !== undefined || enteredBatchPrice !== undefined || mrpAction === "keep-old") ? { mrpAction } : {}),
            });
            if (res?.mrpNotice) {
              const { oldMrp: prior, newMrp: next, oldStockQty, mode } = res.mrpNotice;
              message(
                mode === "fifo-new" && oldStockQty > 0
                  ? `Stock added at new MRP ${price(next, currency)} · Old stock (${qty(oldStockQty)} ${current?.unit || ""}) sells first at ${price(prior, currency)}`
                  : `Product MRP updated: ${price(prior, currency)} → ${price(next, currency)}`,
                "information",
              );
            }
            return res;
          },
          isAllVariantsMode ? "All variant stocks updated" : "Stock updated",
        )
      }
    >
      <div className="grid gap-1.5">
        <label className="text-xs font-semibold text-ink" htmlFor="stock-find-product">
          Find product
        </label>
        <div className="flex items-center gap-2">
          <input
            id="stock-find-product"
            className="min-w-0 flex-1"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              if (searchNote) setSearchNote("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void handleProductSearch();
              }
            }}
            placeholder="Search by product name, SKU (e.g. SGS-173) or barcode"
          />
          <button
            type="button"
            className="secondary shrink-0 px-3.5"
            disabled={searching}
            onClick={() => void handleProductSearch()}
          >
            <Search size={15} aria-hidden="true" />
            <span>{searching ? "Finding…" : "Search"}</span>
          </button>
        </div>
        {searchNote && (
          <p className="text-xs text-accent-text" role="status">
            {searchNote}
          </p>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <ProductPick
          {...{
            products,
            value: product,
            onChange: (value) => {
              setProduct(value);
              setSellUnit("");
              setBatchMrpInput("");
              setBatchPriceInput("");
              setMrpAction("fifo-new");
            },
            variant,
            showVariantPicker: !isAllVariantsMode,
            onVariant: (value) => {
              setVariant(value);
              setBatchMrpInput("");
              setBatchPriceInput("");
            },
          }}
        />
        {hasVariants && (
          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft/60 px-3 py-2">
            <span className="text-xs font-semibold text-ink">Update mode</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                className={updateAllVariants ? "primary min-h-8 px-3 text-xs" : "secondary min-h-8 px-3 text-xs"}
                onClick={() => setUpdateAllVariants(true)}
              >
                All variants ({activeVariants.length})
              </button>
              <button
                type="button"
                className={!updateAllVariants ? "primary min-h-8 px-3 text-xs" : "secondary min-h-8 px-3 text-xs"}
                onClick={() => setUpdateAllVariants(false)}
              >
                Single variant movement
              </button>
            </div>
          </div>
        )}
        {isAllVariantsMode ? (
          <section className="sm:col-span-2 grid gap-3 rounded-2xl border border-line bg-soft/45 p-3.5" aria-label="Update all variants stock">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <strong className="text-sm text-ink">All Variants Stock</strong>
                <p className="text-xs text-muted">
                  Current total: <strong className="text-ink">{qty(current?.available || 0)} {current?.unit}</strong>
                  {effectiveBaseQty > 0 ? ` (includes ${qty(effectiveBaseQty)} unallocated base)` : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  className={bulkMode === "set" ? "primary min-h-8 px-2.5 text-xs" : "secondary min-h-8 px-2.5 text-xs"}
                  onClick={() => setBulkMode("set")}
                >
                  Set exact stock
                </button>
                <button
                  type="button"
                  className={bulkMode === "delta" ? "primary min-h-8 px-2.5 text-xs" : "secondary min-h-8 px-2.5 text-xs"}
                  onClick={() => setBulkMode("delta")}
                >
                  Add / Subtract (+ / -)
                </button>
              </div>
            </div>
            {effectiveBaseQty > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/40 bg-[color-mix(in_srgb,var(--warning)_10%,var(--card))] px-3 py-2 text-xs">
                <label className="flex items-center gap-2 font-medium text-ink">
                  <input
                    type="checkbox"
                    checked={convertBase}
                    onChange={(event) => setConvertBase(event.target.checked)}
                  />
                  <span>
                    Clear unallocated base stock ({qty(effectiveBaseQty)} {current?.unit}) into variant stocks below
                  </span>
                </label>
                <button
                  type="button"
                  className="secondary min-h-7 px-2 text-[11px]"
                  onClick={() => {
                    const count = activeVariants.length;
                    if (!count) return;
                    const baseUnits = Math.round(qty(effectiveBaseQty));
                    const each = Math.floor(baseUnits / count);
                    const rem = baseUnits % count;
                    const splitMap = {};
                    activeVariants.forEach((v, idx) => {
                      const existing = bulkMode === "set" ? Math.round(qty(variantAvailableBase(v.key))) : 0;
                      splitMap[v.key] = String(existing + each + (idx < rem ? 1 : 0));
                    });
                    setVariantInputs(splitMap);
                    setConvertBase(true);
                  }}
                >
                  Split {qty(effectiveBaseQty)} evenly
                </button>
              </div>
            )}
            <div className="grid gap-2">
              {activeVariants.map((v) => {
                const curBase = variantAvailableBase(v.key);
                const curQty = qty(curBase);
                return (
                  <div
                    key={v.key}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-line bg-card px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {v.images?.[0] ? (
                        <img src={v.images[0]} alt="" className="size-9 shrink-0 rounded-lg bg-white object-contain p-0.5" />
                      ) : v.color ? (
                        <span className="size-5 shrink-0 rounded-full border border-black/20" style={{ background: v.color }} />
                      ) : null}
                      <div className="min-w-0">
                        <strong className="block truncate text-sm text-ink">{v.name}</strong>
                        <small className="block truncate text-xs text-muted">
                          {v.sku ? `${v.sku} · ` : ""}Current: <strong className="text-ink">{curQty} {current?.unit}</strong>
                          {(v.mrp ?? current?.mrp) ? ` · MRP ${price(v.mrp ?? current.mrp, currency)}` : ""}
                        </small>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        className="w-24 text-right font-semibold tabular-nums"
                        type="number"
                        step="any"
                        min={bulkMode === "set" ? "0" : undefined}
                        aria-label={`${v.name} quantity`}
                        placeholder={bulkMode === "set" ? String(curQty) : "+0"}
                        value={variantInputs[v.key] ?? ""}
                        onChange={(event) =>
                          setVariantInputs((prev) => ({ ...prev, [v.key]: event.target.value }))
                        }
                      />
                      <span className="text-xs text-muted">{current?.unit}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
              <span>
                Total after save:{" "}
                <strong className="text-ink">
                  {qty(
                    (convertBase ? 0 : effectiveBaseQty) +
                      activeVariants.reduce((sum, v) => {
                        const raw = variantInputs[v.key];
                        const cur = variantAvailableBase(v.key);
                        if (bulkMode === "set") {
                          return sum + (raw === "" || raw == null ? cur : milli(raw));
                        }
                        return sum + cur + (raw === "" || raw == null ? 0 : milli(raw));
                      }, 0),
                  )}{" "}
                  {current?.unit}
                </strong>
              </span>
            </div>
          </section>
        ) : (
        <>
        {unitOptions.length > 0 && (
          <Field label="Entry unit">
            <Select value={sellUnit} onChange={(e) => setSellUnit(e.target.value)}>
              <option value="">Base unit ({current.unit})</option>
              {unitOptions.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.name} ({u.conversion / 1000} {current.unit})
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Movement type">
          <Select
            value={type}
            onChange={(event) => setType(event.target.value)}
          >
            {[
              "stock-in",
              "stock-out",
              "adjustment",
              "damage",
              "expiry",
              "supplier-return",
              "opening",
            ].map((item) => (
              <option key={item}>{item}</option>
            ))}
          </Select>
        </Field>
        {type === "adjustment" && (
          <Field label="Direction">
            <Select
              value={direction}
              onChange={(event) => setDirection(event.target.value)}
            >
              <option value="in">Increase</option>
              <option value="out">Decrease</option>
            </Select>
          </Field>
        )}
        <Field
          label={
            chosenUnit
              ? `Quantity (${chosenUnit.name} · available ${availableQty} · ${Number(qtyInput || 0) * (chosenUnit.conversion / 1000)} ${current?.unit || ""})`
              : `Quantity (available ${availableQty} ${current?.unit || ""})`
          }
          name="quantity"
          type="number"
          min=".001"
          step=".001"
          required
          value={qtyInput}
          placeholder="Enter quantity"
          onChange={(e) => setQtyInput(e.target.value)}
        />
        {inbound ? (
          <>
            <Field
              placeholder="Enter unit cost"
              label="Unit cost (optional)"
              name="unitCost"
              type="number"
              min="0"
              step=".01"
            />
            <Field placeholder="Enter batch number" label="Batch number" name="batch" />
            <Field
              hint="10 Nov 2026"
              label="Manufacturing date"
              name="manufacturedAt"
              type="date"
            />
            <Field hint="10 Nov 2027" label="Expiry date" name="expiresAt" type="date" />
          </>
        ) : (
          <Field label="Specific batch (optional)">
            <Select name="batchId">
              <option value="">Allocate automatically (Oldest first)</option>
              {available.data?.batches
                .filter((row) => row.quantity > 0 && row.variant === variant)
                .map((row) => (
                  <option key={row._id} value={row._id}>
                    {row.code}{row.mrp ? ` · MRP ${price(row.mrp, currency)}` : ""} · {qty(row.quantity)} remaining
                  </option>
                ))}
            </Select>
          </Field>
        )}
        </>
        )}
      </div>
      {(inbound || isAllVariantsMode) && current && (
        <section className="grid gap-2.5 rounded-2xl border border-line bg-soft/60 p-3.5" aria-label="Batch MRP & Old-First Selling">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <strong className="flex items-center gap-1.5 text-sm text-ink">
                <IndianRupee size={15} aria-hidden="true" />
                Batch MRP & Price
              </strong>
              <p className="text-xs text-muted">
                Old MRP: <strong className="text-ink">{price(oldMrp, currency)}</strong> · Selling: <strong className="text-ink">{price(oldPrice, currency)}</strong> · Available: {availableQty} {current.unit}
              </p>
            </div>
            {(oldMrp > 0 || oldPrice > 0) && (
              <button
                type="button"
                className="secondary min-h-8 px-2.5 text-xs"
                onClick={applyOldMrpToNewStock}
              >
                Use Old MRP ({price(oldMrp || oldPrice, currency)})
              </button>
            )}
          </div>
          {pendingMrpInfo?.hasPendingMrp && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--warning)]/40 bg-[color-mix(in_srgb,var(--warning)_10%,var(--card))] px-3 py-2 text-xs">
              <span>
                Queued stock has new MRP <strong>{price(pendingMrpInfo.upcomingMrp, currency)}</strong>; old <strong>{qty(pendingMrpInfo.currentQty)} {current.unit}</strong> sells first at {price(pendingMrpInfo.currentMrp, currency)}.
              </span>
              <button
                type="button"
                className="secondary min-h-8 px-2.5 text-xs"
                disabled={syncingMrp}
                onClick={() => void unifyBatchesToMrp(oldMrp, oldPrice, `All batches matched to old MRP ${price(oldMrp, currency)}`)}
              >
                {syncingMrp ? "Updating…" : `Keep All at Old MRP (${price(oldMrp, currency)})`}
              </button>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="New batch MRP (optional)"
              type="number"
              min="0"
              step=".01"
              value={batchMrpInput}
              placeholder={oldMrp ? `Keep old (${moneyNumber(oldMrp)})` : "Enter new MRP"}
              onChange={(event) => {
                setBatchMrpInput(event.target.value);
                if (mrpAction === "keep-old") setMrpAction("fifo-new");
              }}
            />
            <div className="grid gap-1.5">
              <Field
                label="New selling price (optional)"
                type="number"
                min="0"
                step=".01"
                value={batchPriceInput}
                placeholder={oldPrice ? `Keep old (${moneyNumber(oldPrice)})` : "Auto / selling price"}
                onChange={(event) => {
                  setBatchPriceInput(event.target.value);
                  if (mrpAction === "keep-old") setMrpAction("fifo-new");
                }}
              />
              {batchMrpInput !== "" && Number(batchMrpInput) > 0 && batchPriceInput !== batchMrpInput && (
                <button
                  type="button"
                  className="secondary w-fit min-h-7 px-2.5 text-[11px]"
                  onClick={() => {
                    setBatchPriceInput(batchMrpInput);
                    if (mrpAction === "keep-old") setMrpAction("fifo-new");
                  }}
                >
                  Same selling price ({batchMrpInput})
                </button>
              )}
            </div>
          </div>
          {hasMrpDiff && (isAllVariantsMode ? (current?.available || 0) : availableBase) > 0 && (
            <div className="grid gap-1.5 text-xs">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className={mrpAction === "fifo-new" ? "primary min-h-8 px-3 text-xs" : "secondary min-h-8 px-3 text-xs"}
                  onClick={() => setMrpAction("fifo-new")}
                >
                  Sell old stock first (FIFO)
                </button>
                <button
                  type="button"
                  className={mrpAction === "replace-all" ? "primary min-h-8 px-3 text-xs" : "secondary min-h-8 px-3 text-xs"}
                  onClick={() => setMrpAction("replace-all")}
                >
                  Apply new MRP to old stock too
                </button>
              </div>
              <p className="text-muted">
                {mrpAction === "fifo-new"
                  ? `Old ${availableQty} ${current.unit} stay at ${price(oldMrp, currency)} MRP & sell first; new stock enters with updated MRP & sends notice.`
                  : "All existing & new stock will immediately switch to the entered MRP."}
              </p>
            </div>
          )}
        </section>
      )}
    </ModalForm>
  );
}
export function Suppliers() {
  const action = useAction();
  const query = useAdmin("suppliers", "/admin/suppliers");
  const [edit, setEdit] = useState(null);
  return (
    <Page
      title="Suppliers"
      description="Maintain the contacts and vendor details your team uses to buy stock."
      actions={
        <button className="primary" onClick={() => setEdit({})}>
          <Plus size={17} /> Add supplier
        </button>
      }
    >
      <Panel title="Supplier directory">
        <Data query={query} loading="suppliers">
          {(rows) => (
            <Table
              rows={rows}
              columns={[
                ["Supplier", "name"],
                ["Contact", "contact"],
                ["Phone", "phone"],
                ["Email", "email"],
                ["Status", (row) => status(row.active ? "active" : "inactive")],
                [
                  "",
                  (row) => (
                    <div className="flex flex-wrap items-center gap-2.5">
                      <a
                        className="text-button"
                        href={"/admin/purchases?supplier=" + row._id}
                      >
                        Purchases
                      </a>
                      <button
                        className="secondary"
                        onClick={() => setEdit(row)}
                      >
                        Edit
                      </button>
                    </div>
                  ),
                ],
              ]}
            />
          )}
        </Data>
      </Panel>
      {edit && (
        <ModalForm
          fullscreenMobile
          subtitle={edit._id ? edit.name : "Vendor details"}
          title={edit._id ? "Edit supplier" : "Add supplier"}
          onClose={() => setEdit(null)}
          onSubmit={(values) =>
            action(() =>
              send(
                "/admin/suppliers" + (edit._id ? "/" + edit._id : ""),
                { ...values, active: values.active === "on" },
                edit._id ? "PUT" : "POST",
              ),
            )
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              placeholder="Sunrise Distributors"
              label="Business name"
              name="name"
              defaultValue={edit.name}
              required
            />
            <Field
              placeholder="Priya Sharma"
              label="Contact name"
              name="contact"
              defaultValue={edit.contact}
            />
            <Field placeholder="9876543210" label="Phone" name="phone" defaultValue={edit.phone} />
            <Field
              placeholder="sales@example.com"
              label="Email"
              type="email"
              name="email"
              defaultValue={edit.email}
            />
            <Field
              placeholder="09ABCDE1234F1Z5"
              label="GSTIN / Tax ID"
              name="taxId"
              defaultValue={edit.taxId}
            />
            <Field placeholder="12 Market Road, Lucknow, 226001" label="Address" name="address" defaultValue={edit.address} />
          </div>
          <label>
            <input
              type="checkbox"
              name="active"
              defaultChecked={edit.active ?? true}
            />{" "}
            Active supplier
          </label>
        </ModalForm>
      )}
    </Page>
  );
}
export function Purchases({ store, user }) {
  const action = useAction();
  const suppliers = useAdmin("suppliers", "/admin/suppliers");
  const [supplier, setSupplier] = useState(
    new URLSearchParams(location.search).get("supplier") || "",
  );
  const [edit, setEdit] = useState(false);
  const [details, setDetails] = useState(null);
  const query = useAdmin(
    "purchases",
    "/admin/purchases?" + parameters({ supplier }),
  );
  const managing = ["Owner", "Admin"].includes(user.role);
  return (
    <Page
      title="Purchases"
      description="Track supplier orders, receive inventory and record invoices and payments."
      actions={
        <button className="primary" onClick={() => setEdit(true)}>
          <Plus size={17} /> New order
        </button>
      }
    >
      <Panel
        title="Purchase orders"
        aside={
          <Select
            value={supplier}
            aria-label="Filter by supplier"
            onChange={(event) => setSupplier(event.target.value)}
          >
            <option value="">All suppliers</option>
            {suppliers.data?.map((row) => (
              <option key={row._id} value={row._id}>
                {row.name}
              </option>
            ))}
          </Select>
        }
      >
        <Data query={query} loading="purchases">
          {(rows) => (
            <>
              <div className="purchase-summary">
                <span>
                  Received{" "}
                  <strong>
                    {price(
                      rows
                        .filter((row) => row.status === "received")
                        .reduce((sum, row) => sum + row.total, 0),
                      store.currency,
                    )}
                  </strong>
                </span>
                <span>
                  Outstanding{" "}
                  <strong>
                    {price(
                      rows.reduce((sum, row) => sum + row.outstanding, 0),
                      store.currency,
                    )}
                  </strong>
                </span>
              </div>
              <Table
                rows={rows}
                columns={[
                  ["Date", (row) => day(row.createdAt)],
                  ["Supplier", (row) => selectName(row.supplier)],
                  ["Invoice", (row) => row.invoice || "—"],
                  ["Status", (row) => status(row.status)],
                  ["Total", (row) => price(row.total, store.currency)],
                  [
                    "Outstanding",
                    (row) => price(row.outstanding, store.currency),
                  ],
                  ["Due", (row) => day(row.dueAt)],
                  [
                    "",
                    (row) => (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          className="secondary"
                          onClick={() => setDetails(row)}
                        >
                          Details
                        </button>
                        {row.status === "ordered" && (
                          <>
                            <button
                              className="text-button"
                              onClick={() =>
                                action(
                                  () =>
                                    send(
                                      "/admin/purchases/" +
                                        row._id +
                                        "/receive",
                                    ),
                                  "Order received",
                                ).catch(() => {})
                              }
                            >
                              Receive
                            </button>
                            <button
                              className="text-button danger"
                              onClick={() =>
                                action(
                                  () =>
                                    send(
                                      "/admin/purchases/" + row._id + "/cancel",
                                    ),
                                  "Order cancelled",
                                ).catch(() => {})
                              }
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    ),
                  ],
                ]}
              />
            </>
          )}
        </Data>
      </Panel>
      {edit && (
        <OrderForm
          suppliers={suppliers.data || []}
          onClose={() => setEdit(false)}
        />
      )}
      {details && (
        <PurchaseDetail
          row={details}
          managing={managing}
          store={store}
          onClose={() => setDetails(null)}
        />
      )}
    </Page>
  );
}
function PurchaseDetail({ row, managing, store, onClose }) {
  const action = useAction();
  const payment = useAdmin(
    "purchase-payments",
    "/admin/purchases/" + row._id + "/payments",
    managing,
  );
  const canPay = managing && row.outstanding > 0;
  return (
    <ModalForm
      fullscreenMobile
      subtitle={day(row.createdAt)}
      title={"Purchase · " + (row.invoice || selectName(row.supplier))}
      wide
      onClose={onClose}
      button={canPay ? "Record payment" : "Close"}
      onSubmit={(values) =>
        canPay
          ? action(
              () =>
                send("/admin/purchases/" + row._id + "/payments", {
                  amount: paise(values.amount),
                  method: values.method,
                  reference: values.reference,
                }),
              "Supplier payment recorded","payment",
            )
          : Promise.resolve()
      }
    >
      <Table
        rows={row.lines}
        columns={[
          ["Product", (line) => selectName(line.product)],
          ["Quantity", (line) => qty(line.quantity)],
          ["Unit cost", (line) => price(line.unitCost, store.currency)],
          ["Batch", "batch"],
        ]}
      />
      {managing && (
        <Data query={payment} loading="ledger" loadingCount={3}>
          {(rows) => (
            <>
              <h3>Payment history</h3>
              <Table
                rows={rows}
                columns={[
                  ["Recorded", (item) => day(item.createdAt)],
                  ["Method", "method"],
                  ["Amount", (item) => price(item.amount, store.currency)],
                  ["Reference", "reference"],
                ]}
              />
            </>
          )}
        </Data>
      )}
      {canPay && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            placeholder="1500.00"
            label="Payment amount"
            name="amount"
            required
            type="number"
            min=".01"
            max={row.outstanding / 100}
            step=".01"
          />
          <Field label="Method">
            <Select name="method">
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </Select>
          </Field>
          <Field placeholder="Bank transfer or UPI transaction ID" label="Reference" name="reference" />
        </div>
      )}
    </ModalForm>
  );
}
const newLine = () => ({
  product: "",
  variant: "",
  sellUnit: "",
  quantity: "",
  unitCost: "",
  batch: "",
  manufacturedAt: "",
  expiresAt: "",
});
function OrderForm({ suppliers, onClose }) {
  const action = useAction();
  const [search, setSearch] = useState("");
  const [lines, setLines] = useState([newLine()]);
  const found = useProductChoices(search).data?.items || [];
  const [known, setKnown] = useState([]);
  const choices = Array.from(
    new Map([...known, ...found].map((row) => [row._id, row])).values(),
  );
  const setLine = (index, key, value) =>
    setLines((current) =>
      current.map((line, i) =>
        i === index ? { ...line, [key]: value } : line,
      ),
    );
  return (
    <ModalForm
      fullscreenMobile
      subtitle="Supplier order & stock entry"
      title="New purchase order"
      onClose={onClose}
      wide
      button="Save purchase"
      onSubmit={(values) =>
        action(
          () =>
            send("/admin/purchases", {
              supplier: values.supplier,
              invoice: values.invoice,
              dueAt: values.dueAt || undefined,
              receive: values.receive === "on",
              lines: lines.map((row) => ({
                ...row,
                sellUnit: row.sellUnit || "",
                quantity: milli(row.quantity),
                unitCost: paise(row.unitCost),
                manufacturedAt: row.manufacturedAt || undefined,
                expiresAt: row.expiresAt || undefined,
              })),
            }),
          "Purchase saved",
        )
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Supplier">
          <Select name="supplier" required>
            <option value="">Choose supplier…</option>
            {suppliers
              .filter((row) => row.active)
              .map((row) => (
                <option key={row._id} value={row._id}>
                  {row.name}
                </option>
              ))}
          </Select>
        </Field>
        <Field placeholder="SUP-INV-101" label="Invoice / order reference" name="invoice" />
        <Field hint="31 Dec 2026" label="Payment due date" name="dueAt" type="date" />
        <Field
          label="Find products"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Name or SKU"
        />
      </div>
      {lines.map((row, index) => (
        <section className="order-line" key={index}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <strong>
              <Boxes size={17} /> Stock line {index + 1}
            </strong>
            {lines.length > 1 && (
              <button
                type="button"
                className="text-button danger"
                onClick={() => setLines(lines.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <ProductPick
              products={choices}
              value={row.product}
              variant={row.variant}
              onVariant={(value) => setLine(index, "variant", value)}
              onChange={(value) => {
                setLine(index, "product", value);
                setLine(index, "sellUnit", "");
                setKnown((current) => [
                  ...current,
                  ...found.filter((item) => item._id === value),
                ]);
              }}
            />
            {(() => {
              const lineProd = choices.find(item => item._id === row.product);
              const lineUnits = lineProd?.multiUnitEnabled ? (lineProd.sellingUnits || []).filter(u => u.active !== false) : [];
              return lineUnits.length > 0 ? (
                <Field label="Purchase unit">
                  <Select value={row.sellUnit || ''} onChange={e => setLine(index, 'sellUnit', e.target.value)}>
                    <option value="">Base unit ({lineProd.unit})</option>
                    {lineUnits.map(u => <option key={u.key} value={u.key}>{u.name} ({u.conversion / 1000} {lineProd.unit})</option>)}
                  </Select>
                </Field>
              ) : null;
            })()}
            {[
              ["quantity", "Quantity", { type: "number", step: ".001", placeholder: "10" }],
              ["unitCost", "Unit purchase cost", { type: "number", step: ".01", placeholder: "45.50" }],
              ["batch", "Batch number", { type: "text", placeholder: "BATCH-001" }],
              ["manufacturedAt", "Manufacturing date", { type: "date", hint: "10 Nov 2026" }],
              ["expiresAt", "Expiry date", { type: "date", hint: "10 Nov 2027" }],
            ].map(([key, label, input]) => (
              <Field
                key={key}
                label={label}
                {...input}
                min={key === "quantity" ? ".001" : "0"}
                required={input.type === "number"}
                value={row[key]}
                onChange={(event) => setLine(index, key, event.target.value)}
              />
            ))}
          </div>
        </section>
      ))}
      <button
        type="button"
        className="secondary"
        onClick={() => setLines([...lines, newLine()])}
      >
        <Plus size={16} /> Add line
      </button>
      <label>
        <input name="receive" type="checkbox" /> Receive inventory now
      </label>
    </ModalForm>
  );
}
