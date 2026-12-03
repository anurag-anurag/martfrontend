import { priceLine,retailDay } from '../../../Shared/pricing.mjs';
import { useSearchParams } from 'react-router-dom';
import { useEffect,useRef,useState } from "react";
import {
  Barcode,
  Download,
  Plus,
  Printer,
  Search,
  ShoppingCart,
  Trash2,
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
import { Dialog, Empty, Field, Pager, useAction, useAdmin } from "../../components/ui/index.jsx";
import {
  Data,
  ModalForm,
  Page,
  Panel,
  Table,
  day,
  timestamp,
  today,
} from "../../components/admin/shared.jsx";

import { InvoiceSharing,invoicePdfPath } from '../../components/admin/invoice-sharing.jsx';
import { DeliveryActions,DeliveryStatus } from '../../components/admin/whatsapp-delivery.jsx';
import { ShoppingRequests } from '../../components/admin/shopping-requests.jsx';

const methods = [
  ["cash", "Cash"],
  ["upi", "UPI"],
  ["card", "Card"],
  ["credit", "Customer credit"],
];
const allowedMethods = (credit = false) =>
  methods.slice(0, credit ? 4 : 3).map(([value, label]) => (
    <option key={value} value={value}>
      {label}
    </option>
  ));
const unitStep = (unit) =>
  ["piece", "packet", "box", "dozen"].includes(unit) ? 1 : 0.001;
export function POS({ store }) {
  const action = useAction();
  const [params,setParams]=useSearchParams();
  const incoming=params.get("reference");
  const [scan, setScan] = useState("");
  const [q, setQ] = useState("");
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState("");
  const [delivery,setDelivery]=useState({});
  const [request, setRequest] = useState(null);
  const [tenders, setTenders] = useState([
    { method: "cash", amount: "", reference: "" },
  ]);
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [options, setOptions] = useState(null);
  const [showRequests, setShowRequests] = useState(incoming?"reference":"");
  const last = useRef(null);
  useEffect(()=>{if(incoming)setShowRequests('reference');},[incoming]);
  const choices = useAdmin(
    "pos-products",
    "/admin/products?" + parameters({ q, status: "active", limit: 16 }),
  );
  const customers = useAdmin("customers", "/admin/customers");
  const billing=useAdmin('whatsapp-availability','/admin/whatsapp-billing/availability',true,15000);
  const billingMode=billing.data?.mode||'free';
  const account=customers.data?.find(row=>row._id===customer)||request?.customer;
  const buyerName=delivery.name??account?.name??request?.contact?.name??'';
  const buyerMobile=delivery.mobile??(request?.contact?.mobile||account?.phone||'');
  const credit=tenders.some(row=>row.method==='credit');
  const format = (amount) => price(amount, store.currency);
  const day=retailDay(new Date(),store.timezone);
  const calculate = row => priceLine(row.product,row.variant,milli(row.count),store.taxEnabled?row.product.tax:0,paise(row.discount),day);
  const total = cart.reduce((sum, row) => sum + calculate(row).total, 0);
  const tax = cart.reduce((sum, row) => sum + calculate(row).gst, 0);
  const net = total - tax;
  const add = (product, variant) => {
    const stock = product.stock[variant || "base"] || 0;
    if (!stock) return message("No sellable stock for this option.", "error");
    const by = Math.min(1, qty(stock));
    const key = product._id + ":" + variant;
    setCart((rows) =>
      rows.some((row) => row.key === key)
        ? rows.map((row) =>
            row.key === key
              ? { ...row, count: Math.min(qty(stock), Number(row.count) + by) }
              : row,
          )
        : [...rows, { key, product, variant, count: by, discount: 0 }],
    );
  };
  const update = (key, patch) =>
    setCart((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  const amountAt = (index) =>
    index === 0 && tenders.length === 1 && tenders[0].amount === ""
      ? total
      : paise(tenders[index].amount);
  const stockIssue=cart.some(row=>row.unavailable||milli(row.count)>(row.product.stock[row.variant||"base"]||0));
  const paid = tenders.reduce((sum, _, i) => sum + amountAt(i), 0);
  const submit = async (event) => {
    event.preventDefault();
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
      const sale = await action(
        () => send("/admin/sales", { ...body, key: last.current.key }),
        "Sale completed","billing",
      );
      setCart([]);
      setRequest(null);
      setCustomer("");setDelivery({});
      setTenders([{ method: "cash", amount: "", reference: "" }]);
      last.current = null;
      const paidInFull=total>0&&body.payments.filter(row=>row.method!=='credit').reduce((sum,row)=>sum+row.amount,0)===total;
      setReceipt({id:sale._id,paymentSuccess:paidInFull&&sale.delivery?.mode==='free'});
    } catch {
      /* The error is shown by the action. */
    } finally {
      setBusy(false);
    }
  };
  const accept=row=>{
    const list=row.items.map(item=>({
      key:item.product+':'+item.variant,
      product:item.productDetails||{_id:item.product,name:item.name,unit:'piece',variants:[],stock:{},price:0,tax:0},
      count:qty(item.quantity),variant:item.variant,discount:0,unavailable:!item.active,
    }));
    if(row.items.some(item=>!item.active||item.available<item.quantity))message('Review unavailable products or quantities before completing this sale.','warning');
    setDelivery({});setCart(list);setRequest(row);setCustomer(row.customer?._id||'');setShowRequests('');setParams({});
  };
  return (
    <Page
      title="Point of sale"
      description="Build a bill, record payments and print the receipt."
      actions={
        <div className="flex flex-wrap gap-2">
          {store.experience.mode==='shopping'&&store.experience.shoppingBag&&store.experience.qrCheckout&&<button className="primary" onClick={()=>setShowRequests('scan')}>Scan Customer Shopping QR</button>}
          <button className="secondary" onClick={()=>setShowRequests('reference')}>Enter Reference Number</button>
          <button className="secondary" onClick={()=>setShowRequests('pending')}>Pending Shopping Requests</button>
        </div>
      }
    >
      <div className="pos-layout">
        <Panel title="Find products">
          <form
            className="search"
            onSubmit={async (event) => {
              event.preventDefault();
              try {
                const row = await api(
                  "/admin/products/scan/" + encodeURIComponent(scan.trim()),
                );
                add(row, row.scannedVariant);
                setScan("");
              } catch (error) {
                message(error.message, "error");
              }
            }}
          >
            <Barcode size={19} />
            <input
              aria-label="Scan barcode or SKU"
              value={scan}
              onChange={(event) => setScan(event.target.value)}
              placeholder="Scan barcode or SKU"
            />
            <button className="text-button" aria-label="Add scanned product">
              <Plus size={19} />
            </button>
          </form>
          <div className="search">
            <Search size={18} />
            <input
              aria-label="Find POS products"
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search by product name"
            />
          </div>
          <Data query={choices}>
            {(data) =>
              data.items.length ? (
                <div className="pos-products">
                  {data.items.map((row) => (
                    <button
                      key={row._id}
                      onClick={() =>
                        row.variants.length ? setOptions(row) : add(row, "")
                      }
                      disabled={!row.available}
                    >
                      <img src={imageFor(row)} alt="" />
                      <span>
                        <strong>{row.name}</strong>
                        <small>
                          {row.sku} · {qty(row.available)} available
                        </small>
                      </span>
                      <strong>{format(priceLine(row).sellingPrice)}</strong>
                      <Plus size={17} />
                    </button>
                  ))}
                </div>
              ) : (
                <Empty title="No matching products" />
              )
            }
          </Data>
        </Panel>
        <Panel
          title="Current bill"
          aside={
            request && <span className="status active">In Billing · {request.code}</span>
          }
        >
          <form className="grid gap-4" onSubmit={submit}>
            {request?.contact&&<div className="rounded-xl border border-line bg-tint p-3 text-sm"><strong>{request.contact.name||'Guest'}</strong>{request.contact.mobile&&<span className="ml-2 text-muted">{request.contact.mobile}</span>}<small className="block text-muted">{request.contact.kind==='registered'?'Registered customer':'Guest customer'}</small></div>}
            <Field label="Customer">
              <select
                value={customer}
                onChange={(event) => {setCustomer(event.target.value);setDelivery({});}}
              >
                <option value="">Walk-in customer</option>
                {customers.data?.map((row) => (
                  <option key={row._id} value={row._id}>
                    {row.name}
                    {row.phone ? " · " + row.phone : ""}
                  </option>
                ))}
                {customer &&
                  request?.customer &&
                  !customers.data?.some((row) => row._id === customer) && (
                    <option value={customer}>{request.customer.name}</option>
                  )}
              </select>
            </Field>
            <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-semibold">{billingMode==='disabled'?'Invoice customer (optional)':'WhatsApp invoice (optional)'}</summary>
              <div className="mt-3 grid gap-2 sm:grid-cols-2"><Field label="Invoice customer name" maxLength={120} value={buyerName} onChange={e=>setDelivery(row=>({...row,name:e.target.value}))}/>
                <Field label={billingMode==='disabled'?'Customer mobile number':'WhatsApp mobile number'} type="tel" maxLength={30} value={buyerMobile} onChange={e=>setDelivery(row=>({...row,mobile:e.target.value,consent:false}))}/></div>
              {billingMode==='cloud'&&<label className="mt-3 flex items-start gap-2 text-sm"><input type="checkbox" checked={!!delivery.consent&&!credit} disabled={!buyerMobile.trim()||credit} onChange={e=>setDelivery(row=>({...row,consent:e.target.checked}))}/> Customer agrees to receive this invoice on WhatsApp after payment.</label>}
            </details>
            {cart.length ? (
              <div className="bill-items">
                {cart.map((row) => {
                  const stock = qty(
                    row.product.stock[row.variant || "base"] || 0,
                  );
                  const step = unitStep(row.product.unit);
                  const quote=calculate(row);
                  return (
                    <div className="bill-row" key={row.key}>
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div>
                          <strong>{row.product.name}</strong>
                          <small>
                            {row.product.variants.find(
                              (item) => item.key === row.variant,
                            )?.name || row.product.sku}
                          </small>
                        </div>
                        <button
                          className="icon-button"
                          type="button"
                          aria-label={"Remove " + row.product.name}
                          onClick={() =>
                            setCart((rows) =>
                              rows.filter((item) => item.key !== row.key),
                            )
                          }
                        >
                          <Trash2 size={17} />
                        </button>
                      </div>
                      <div className="bill-input">
                        <Field
                          label="Qty"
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
                        <Field
                          label="Manual discount %"
                          type="number"
                          min="0"
                          max="100"
                          step=".01"
                          value={row.discount}
                          onChange={(event) =>
                            update(row.key, { discount: event.target.value })
                          }
                        />
                        <strong>{format(quote.total)}</strong>
                      </div>
                      <small>{format(quote.sellingPrice)} per {row.product.unit}{quote.savings>0&&<> · MRP <del>{format(quote.originalUnit)}</del> · Saves {format(quote.savings)}</>}</small>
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
              <span>
                Net sales <strong>{format(net)}</strong>
              </span>
              {store.taxEnabled && (
                <span>
                  GST <strong>{format(tax)}</strong>
                </span>
              )}
              <span className="grand-total">
                Total <strong>{format(total)}</strong>
              </span>
            </div>
            {cart.length > 0 && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <h3>Record payment</h3>
                  <button
                    className="text-button"
                    type="button"
                    disabled={tenders.length >= 8}
                    onClick={() =>
                      setTenders((rows) => [
                        ...rows,
                        { method: "upi", amount: "", reference: "" },
                      ])
                    }
                  >
                    <Plus size={16} /> Split payment
                  </button>
                </div>
                {tenders.map((row, index) => {
                  const change = (key, value) =>
                    setTenders((rows) =>
                      rows.map((item, i) =>
                        i === index ? { ...item, [key]: value } : item,
                      ),
                    );
                  return (
                    <div className="payment-row" key={index}>
                      <Field label="Method">
                        <select
                          value={row.method}
                          onChange={(event) =>
                            change("method", event.target.value)
                          }
                        >
                          {allowedMethods(!!customer)}
                        </select>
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
                        label="Reference"
                        value={row.reference}
                        onChange={(event) =>
                          change("reference", event.target.value)
                        }
                      />
                      {tenders.length > 1 && (
                        <button
                          type="button"
                          className="icon-button"
                          aria-label="Remove payment"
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
                <p className="muted">
                  UPI and card entries record what was received at the counter.
                </p>
                {paid !== total && (
                  <p className="form-error">
                    Payments recorded {format(paid)} · Total {format(total)}
                  </p>
                )}
              </>
            )}
            <button
              className="primary"
              disabled={busy || !cart.length || paid !== total || stockIssue}
            >
              <ShoppingCart size={18} />
              {busy ? "Completing…" : "Complete sale"}
            </button>
            {(cart.length > 0 || request) && (
              <button
                type="button"
                className="text-button danger"
                onClick={() => {
                  setCart([]);
                  setRequest(null);
                  setCustomer("");setDelivery({});
                  setTenders([{ method: "cash", amount: "", reference: "" }]);
                }}
              >
                Clear bill
              </button>
            )}
          </form>
        </Panel>
      </div>
      {receipt && <Receipt {...receipt} onClose={() => setReceipt(null)} />}
      {options && (
        <Dialog title={options.name} onClose={() => setOptions(null)}>
          <div className="grid gap-4">
            {[{ key: "", name: "Standard" }, ...options.variants].map(
              (item) => (
                <button
                  key={item.key}
                  className="secondary"
                  disabled={!options.stock[item.key || "base"]}
                  onClick={() => {
                    add(options, item.key);
                    setOptions(null);
                  }}
                >
                  {item.name} · {format(item.price ?? options.price)} ·{" "}
                  {qty(options.stock[item.key || "base"] || 0)} available
                </button>
              ),
            )}
          </div>
        </Dialog>
      )}
      {showRequests && <ShoppingRequests initialCode={incoming||''} openScanner={showRequests==='scan'} cartBusy={cart.length>0} accept={accept} store={store} onClose={()=>{setShowRequests('');setParams({});}}/>}
    </Page>
  );
}
export function Receipt({id,onClose,paymentSuccess=false,sharing=false}) {
  const query = useAdmin("receipt", "/admin/sales/" + id);
  return (
    <Dialog title={paymentSuccess?'Payment successful':sharing?'Share invoice':'Sale receipt'} wide onClose={onClose}>
      <Data query={query}>
        {(sale) => {
          const format = (value) => price(value, sale.invoice.currency);
          const manual=sale.delivery?.mode==='free';
          const actions=<><a className="secondary" href={invoicePdfPath(id)}><Download size={17}/> Download PDF</a>
            <button type="button" className="secondary" onClick={()=>window.print()}><Printer size={17}/> Print Invoice</button></>;
          return (
            <>
              {manual&&<InvoiceSharing key={sale._id} sale={sale} paymentSuccess={paymentSuccess}>{actions}</InvoiceSharing>}
              <article className="print-area receipt">
                <h2>{sale.invoice.name}</h2>
                {(sale.invoice.address||sale.invoice.phone)&&<p>{[sale.invoice.address,sale.invoice.phone].filter(Boolean).join(' · ')}</p>}
                {sale.invoice.taxEnabled && sale.invoice.taxId && (
                  <p>GSTIN {sale.invoice.taxId}</p>
                )}
                <p>
                  {sale.number} · {timestamp(sale.createdAt)}
                </p>
                <Table
                  rows={sale.items}
                  columns={[
                    [
                      "Item",
                      (row) =>
                        row.name + (row.variant ? " / " + row.variant : ""),
                    ],
                    ["Quantity", (row) => qty(row.quantity) + " " + row.unit],
                    ["Selling price", (row) => format(row.sellingPrice ?? row.unitPrice)],
                    ["MRP",row=>row.originalUnit>(row.sellingPrice??row.unitPrice)?format(row.originalUnit):"—"],
                    ["Savings / discounts", (row) => format(Math.max(row.discount,row.customerSavings||0))],
                    ...(sale.invoice.taxEnabled
                      ? [["GST", (row) => format(row.tax)]]
                      : []),
                    ["Total", (row) => format(row.net + row.tax)],
                  ]}
                />
                <div className="bill-totals">
                  <span>
                    Net sales <strong>{format(sale.net)}</strong>
                  </span>
                  {sale.invoice.taxEnabled && (
                    <span>
                      GST <strong>{format(sale.tax)}</strong>
                    </span>
                  )}
                  <span className="grand-total">
                    Invoice total <strong>{format(sale.total)}</strong>
                  </span>
                  {sale.refunds.map((refund) => (
                    <span key={refund._id}>
                      {timestamp(refund.at)} · Refund{" "}
                      <strong>{format(refund.net + refund.tax)}</strong>
                    </span>
                  ))}
                </div>
                {sale.payments
                  .filter((payment) => payment.type === "sale")
                  .map((payment) => (
                    <p key={payment._id}>
                      Recorded {payment.method.toUpperCase()}{" "}
                      {format(payment.amount)} {payment.reference}
                    </p>
                  ))}
                <p>{sale.invoice.footer}</p>
              </article>
              {!manual&&<div className="dialog-actions">{actions}</div>}
            </>
          );
        }}
      </Data>
    </Dialog>
  );
}
export function Sales({ store, user }) {
  const [params]=useSearchParams();
  const invoice=params.get('invoice');
  const [page, setPage] = useState(1);
  const [number, setNumber] = useState(invoice||'');
  const [filter, setFilter] = useState(invoice||'');
  useEffect(()=>{if(invoice){setNumber(invoice);setFilter(invoice);setPage(1);}},[invoice]);
  const [receipt, setReceipt] = useState(null);
  const [refund, setRefund] = useState(null);
  const query = useAdmin(
    "sales",
    "/admin/sales?" + parameters({ page, number: filter, limit: 25 }),true,10000,
  );
  const manager = ["Owner", "Admin"].includes(user.role);
  return (
    <Page
      title="Sales & returns"
      description="Find completed transactions, reprint invoices and record customer returns."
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
              aria-label="Invoice number"
              value={number}
              onChange={(event) => setNumber(event.target.value)}
              placeholder="Exact invoice number"
            />
            <button className="text-button">Find</button>
          </form>
        }
      >
        <Data query={query}>
          {(data) => (
            <>
              <Table
                rows={data.items}
                columns={[
                  ["Invoice", "number"],
                  ["Date", (row) => timestamp(row.createdAt)],
                  ['Customer',row=><div>{row.buyer?.name||'Walk-in Customer'}{row.buyer?.mobile&&<small className="block text-muted">{row.buyer.mobile}</small>}</div>],
                  ['WhatsApp',row=><DeliveryStatus sale={row}/>],
                  ["Total", (row) => price(row.total, store.currency)],
                  [
                    "Refunded",
                    (row) =>
                      price(
                        row.refunds.reduce(
                          (sum, item) => sum + item.net + item.tax,
                          0,
                        ),
                        store.currency,
                      ),
                  ],
                  [
                    "",
                    (row) => (
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          className="secondary"
                          onClick={() => setReceipt({id:row._id})}
                        >
                          Receipt
                        </button>
                        <DeliveryActions sale={row} onShare={()=>setReceipt({id:row._id,sharing:true})}/>
                        {manager &&
                          row.items.some(
                            (item) => item.quantity > item.returned,
                          ) && (
                            <button
                              className="text-button"
                              onClick={() => setRefund(row)}
                            >
                              Return
                            </button>
                          )}
                      </div>
                    ),
                  ],
                ]}
              />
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
    </Page>
  );
}
function Refund({ sale, onClose }) {
  const last = useRef(null);
  const action = useAction();
  return (
    <ModalForm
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
      {sale.items.map(
        (item, index) =>
          item.quantity > item.returned && (
            <Field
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
        <select name="method">{allowedMethods(!!sale.customer)}</select>
      </Field>
      <Field label="Reason">
        <textarea name="reason" required />
      </Field>
    </ModalForm>
  );
}
export function Customers({ store }) {
  const [edit, setEdit] = useState(false);
  const [view, setView] = useState(null);
  const query = useAdmin("customers", "/admin/customers");
  const action = useAction();
  return (
    <Page
      title="Customers"
      description="View purchase histories and track customer credit balances."
      actions={
        <button className="primary" onClick={() => setEdit(true)}>
          <Plus size={18} /> Add customer
        </button>
      }
    >
      <Panel title="Customer directory">
        <Data query={query}>
          {(rows) => (
            <Table
              rows={rows}
              columns={[
                ["Name", "name"],
                ["Email", "email"],
                ["Phone", "phone"],
                [
                  "",
                  (row) => (
                    <button className="secondary" onClick={() => setView(row)}>
                      Purchase history
                    </button>
                  ),
                ],
              ]}
            />
          )}
        </Data>
      </Panel>
      {edit && (
        <ModalForm
          title="Add customer"
          onClose={() => setEdit(false)}
          onSubmit={(values) =>
            action(() => send("/admin/customers", values), "Customer added")
          }
        >
          <Field label="Name" name="name" required />
          <Field label="Email" name="email" type="email" />
          <Field label="Phone" name="phone" type="tel" />
        </ModalForm>
      )}
      {view && (
        <CustomerDetail
          customer={view}
          {...{ store }}
          onClose={() => setView(null)}
        />
      )}
    </Page>
  );
}
function CustomerDetail({ customer, store, onClose }) {
  const query = useAdmin(
    "ledger",
    "/admin/customers/" + customer._id + "/ledger",
  );
  const action = useAction();
  return (
    <Dialog wide title={customer.name} onClose={onClose}>
      <Data query={query}>
        {(data) => (
          <div className="grid gap-4">
            <h3>Credit balance {price(data.balance, store.currency)}</h3>
            {!!data.balance && (
              <form
                className="grid gap-3 sm:grid-cols-2"
                onSubmit={async (event) => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const values = new FormData(form);
                  try {
                    await action(
                      () =>
                        send("/admin/customers/" + customer._id + "/collect", {
                          amount: paise(values.get("amount")),
                          method: values.get("method"),
                          reference: values.get("reference"),
                        }),
                      "Credit collection recorded",
                    );
                    form.reset();
                  } catch {
                    /* Error is shown by the action. */
                  }
                }}
              >
                <Field
                  label="Amount collected"
                  name="amount"
                  type="number"
                  min=".01"
                  max={data.balance / 100}
                  step=".01"
                  required
                />
                <Field label="Method">
                  <select name="method">{allowedMethods()}</select>
                </Field>
                <Field label="Reference" name="reference" />
                <button className="primary form-end">Record collection</button>
              </form>
            )}
            <h3>Purchase history</h3>
            <Table
              rows={data.sales}
              columns={[
                ["Invoice", "number"],
                ["Date", (row) => day(row.createdAt)],
                ["Total", (row) => price(row.total, store.currency)],
                [
                  "Invoice PDF",
                  (row) => (
                    <a
                      className="text-button"
                      href={"/api/admin/sales/" + row._id + "/invoice.pdf"}
                    >
                      Download
                    </a>
                  ),
                ],
              ]}
            />
            <h3>Credit ledger</h3>
            <Table
              rows={data.payments}
              columns={[
                ["Date", (row) => day(row.createdAt)],
                ["Entry", "type"],
                ["Method", "method"],
                ["Amount", (row) => price(row.amount, store.currency)],
              ]}
            />
          </div>
        )}
      </Data>
    </Dialog>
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
          <input
            type="date"
            aria-label="Cash summary date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        }
      >
        <Data query={query}>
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
