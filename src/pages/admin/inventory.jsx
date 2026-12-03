import { useSearchParams } from 'react-router-dom';
import { useState } from "react";
import { Barcode, Boxes, History, Plus, TriangleAlert } from "lucide-react";
import { api, milli, paise, parameters, price, qty, send } from "../../services/api.js";
import { message } from "../../store/kiosk.js";
import { Field, useAction, useAdmin } from "../../components/ui/index.jsx";
import {
  Data,
  ModalForm,
  Page,
  Panel,
  Table,
  day,
  selectName,
  status,
  timestamp,
} from "../../components/admin/shared.jsx";

function ProductPick({ products, value, onChange, variant, onVariant }) {
  const product = products.find((row) => row._id === value);
  return (
    <>
      <Field label="Product">
        <select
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
        </select>
      </Field>
      {product?.variants.length > 0 && (
        <Field label="Variant">
          <select
            value={variant}
            onChange={(event) => onVariant(event.target.value)}
          >
            <option value="">Standard</option>
            {product.variants.map((item) => (
              <option key={item.key} value={item.key}>
                {item.name}
              </option>
            ))}
          </select>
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
export function Inventory() {
  const [params,setParams]=useSearchParams();
  const [filter, setFilter] = useState(params.get("product")||"");
  const [edit, setEdit] = useState(false);
  const [tab, setTab] = useState(params.has("product")?"reorder":"batches");
  const [scan, setScan] = useState("");
  const query = useAdmin(
    "inventory",
    "/admin/inventory?" + parameters({ product: filter }),
  );
  const products = useProductChoices("").data?.items || [];
  return (
    <Page
      title="Inventory"
      description="Review batch stock, record adjustments, and spot items that need reordering."
      actions={
        <button className="primary" onClick={() => setEdit(true)}>
          <Boxes size={17} /> Update stock
        </button>
      }
    >
      <Panel
        title="Inventory activity"
        aside={
          <div className="flex flex-wrap items-center gap-2.5">
            <form
              className="search small-search"
              onSubmit={async (event) => {
                event.preventDefault();
                try {
                  const product = await api(
                    "/admin/products/scan/" + encodeURIComponent(scan.trim()),
                  );
                  setFilter(product._id);
                  setScan("");
                } catch (error) {
                  message(error.message, "error");
                }
              }}
            >
              <Barcode size={18} />
              <input
                aria-label="Inventory barcode"
                value={scan}
                placeholder="Scan barcode or SKU"
                onChange={(event) => setScan(event.target.value)}
              />
            </form>
            <select
              aria-label="Filter inventory by product"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">All products</option>
              {products.map((row) => (
                <option key={row._id} value={row._id}>
                  {row.name}
                </option>
              ))}
              {filter && !products.some((row) => row._id === filter) && (
                <option value={filter}>Scanned product</option>
              )}
            </select>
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
        <Data query={query}>
          {(data) =>
            tab === "batches" ? (
              <Table
                stackOnPhone
                rows={data.batches}
                columns={[
                  ["Product", (row) => selectName(row.product)],
                  ["Batch", "code"],
                  ["Variant", (row) => row.variant || "Standard"],
                  ["Quantity", (row) => qty(row.quantity)],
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
            ) : tab === "movements" ? (
              <Table
                stackOnPhone
                rows={data.movements}
                columns={[
                  ["Date", (row) => timestamp(row.createdAt)],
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
            )
          }
        </Data>
      </Panel>
      {(edit||params.get('action')==='update')&&<StockForm key={params.get('product')||filter} initial={params.get('product')||filter} onClose={()=>{
        setEdit(false);
        if(params.has('action')) {
          const next=new URLSearchParams(params);
          next.delete('action');
          setParams(next,{replace:true});
        }
      }}/>}
    </Page>
  );
}
export function StockForm({ initial, initialRecord, onClose }) {
  const action = useAction();
  const [search, setSearch] = useState("");
  const [product, setProduct] = useState(initial);
  const [variant, setVariant] = useState("");
  const [type, setType] = useState("stock-in");
  const [direction, setDirection] = useState("in");
  const choices=useProductChoices(search).data?.items||[];
  const loaded=choices.some(row=>row._id===product);
  const selected=useAdmin('stock-product','/admin/products/item/'+product,!!product&&!loaded&&product!==initialRecord?._id);
  const current=product===initialRecord?._id?initialRecord:selected.data;
  const products=current&&!loaded?[current,...choices]:choices;
  const available = useAdmin(
    "inventory",
    "/admin/inventory?product=" + product,
    !!product,
  );
  const inbound =
    type === "stock-in" ||
    type === "opening" ||
    (type === "adjustment" && direction === "in");
  return (
    <ModalForm
      compact
      title="Record stock movement"
      onClose={onClose}
      onSubmit={(values) =>
        action(
          () =>
            send("/admin/inventory/movement", {
              product,
              variant,
              type,
              direction,
              quantity: milli(values.quantity),
              reason: values.reason,
              batchId: values.batchId || undefined,
              unitCost: values.unitCost ? paise(values.unitCost) : undefined,
              batch: values.batch || undefined,
              manufacturedAt: values.manufacturedAt || undefined,
              expiresAt: values.expiresAt || undefined,
            }),
          "Stock updated",
        )
      }
    >
      <Field
        label="Find product"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Name or SKU"
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <ProductPick
          {...{
            products,
            value: product,
            onChange: setProduct,
            variant,
            onVariant: setVariant,
          }}
        />
        <Field label="Movement type">
          <select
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
          </select>
        </Field>
        {type === "adjustment" && (
          <Field label="Direction">
            <select
              value={direction}
              onChange={(event) => setDirection(event.target.value)}
            >
              <option value="in">Increase</option>
              <option value="out">Decrease</option>
            </select>
          </Field>
        )}
        <Field
          label="Quantity"
          name="quantity"
          type="number"
          min=".001"
          step=".001"
          required
        />
        {inbound ? (
          <>
            <Field
              label="Unit cost (optional)"
              name="unitCost"
              type="number"
              min="0"
              step=".01"
            />
            <Field label="Batch number" name="batch" />
            <Field
              label="Manufacturing date"
              name="manufacturedAt"
              type="date"
            />
            <Field label="Expiry date" name="expiresAt" type="date" />
          </>
        ) : (
          <Field label="Specific batch (optional)">
            <select name="batchId">
              <option value="">Allocate automatically</option>
              {available.data?.batches
                .filter((row) => row.quantity > 0 && row.variant === variant)
                .map((row) => (
                  <option key={row._id} value={row._id}>
                    {row.code} · {qty(row.quantity)} remaining
                  </option>
                ))}
            </select>
          </Field>
        )}
      </div>
      <Field label="Reason">
        <textarea name="reason" required />
      </Field>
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
        <Data query={query}>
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
              label="Business name"
              name="name"
              defaultValue={edit.name}
              required
            />
            <Field
              label="Contact name"
              name="contact"
              defaultValue={edit.contact}
            />
            <Field label="Phone" name="phone" defaultValue={edit.phone} />
            <Field
              label="Email"
              type="email"
              name="email"
              defaultValue={edit.email}
            />
            <Field
              label="GSTIN / Tax ID"
              name="taxId"
              defaultValue={edit.taxId}
            />
            <Field label="Address" name="address" defaultValue={edit.address} />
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
          <select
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
          </select>
        }
      >
        <Data query={query}>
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
        <Data query={payment}>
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
            label="Payment amount"
            name="amount"
            required
            type="number"
            min=".01"
            max={row.outstanding / 100}
            step=".01"
          />
          <Field label="Method">
            <select name="method">
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </select>
          </Field>
          <Field label="Reference" name="reference" />
        </div>
      )}
    </ModalForm>
  );
}
const newLine = () => ({
  product: "",
  variant: "",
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
          <select name="supplier" required>
            <option value="">Choose supplier…</option>
            {suppliers
              .filter((row) => row.active)
              .map((row) => (
                <option key={row._id} value={row._id}>
                  {row.name}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Invoice / order reference" name="invoice" />
        <Field label="Payment due date" name="dueAt" type="date" />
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
                setKnown((current) => [
                  ...current,
                  ...found.filter((item) => item._id === value),
                ]);
              }}
            />
            {[
              ["quantity", "Quantity", "number", ".001"],
              ["unitCost", "Unit purchase cost", "number", ".01"],
              ["batch", "Batch number", "text"],
              ["manufacturedAt", "Manufacturing date", "date"],
              ["expiresAt", "Expiry date", "date"],
            ].map(([key, label, type, step]) => (
              <Field
                key={key}
                label={label}
                type={type}
                step={step}
                min={key === "quantity" ? ".001" : "0"}
                required={type === "number"}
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
