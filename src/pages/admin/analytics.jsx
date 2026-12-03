import { useEffect,useState } from "react";
import { animate,motion,useReducedMotion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowUpRight,
  Barcode,
  Boxes,
  ClipboardList,
  Download,
  Package,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  Tags,
  TrendingUp,
  UserRoundPlus,
  Users,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";
import { parameters, price, qty } from "../../services/api.js";
import { Field, useAdmin } from "../../components/ui/index.jsx";
import { Data, Page, Panel, Table, day, timestamp, today } from "../../components/admin/shared.jsx";

function Trend({ data, currency, compact = false }) {
  const amount = (value) => price(value, currency);
  if (!data.some(row => row.net || row.expenses || row.netProfit)) return <p className="muted panel-empty">No sales or expenses in this period.</p>;
  return (
    <div
      className={"chart " + (compact ? "compact" : "")}
      aria-label="Net sales, operating expenses, and profit by period"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 14, right: 12, left: 8, bottom: 6 }}
        >
          <defs>
            <linearGradient id="sales-gradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--accent)" stopOpacity=".3" />
              <stop offset="95%" stopColor="var(--accent)" stopOpacity=".015" />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="3 4"
            vertical={false}
            stroke="var(--border)"
          />
          <XAxis
            dataKey="period"
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            tickFormatter={(key) => (key.length > 7 ? key.slice(5) : key)}
            axisLine={false}
            tickLine={false}
            minTickGap={24}
          />
          <YAxis
            tickFormatter={amount}
            width={89}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            formatter={amount}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
              borderRadius: 12,
            }}
          />
          <Legend />
          <Area
            name="Net sales"
            dataKey="net"
            type="monotone"
            stroke="var(--accent)"
            fill="url(#sales-gradient)"
            strokeWidth={2}
            isAnimationActive={false}
          />
          <Area
            name="Expenses"
            dataKey="expenses"
            type="monotone"
            stroke="var(--gold)"
            fill="transparent"
            strokeWidth={2}
            isAnimationActive={false}
          />
          <Area
            name="Net operating profit"
            dataKey="netProfit"
            type="monotone"
            stroke="#aa8096"
            fill="transparent"
            strokeWidth={2}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
function CategoriesChart({ data, currency }) {
  return data.length ? (
    <div className="chart compact" aria-label="Net revenue by category">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data.slice(0, 8)}
          layout="vertical"
          margin={{ right: 16 }}
        >
          <CartesianGrid horizontal={false} stroke="var(--border)" />
          <XAxis
            type="number"
            tickFormatter={(value) => price(value, currency)}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={92}
            tick={{ fill: "var(--muted)", fontSize: 11 }}
          />
          <Tooltip
            formatter={(value) => price(value, currency)}
            contentStyle={{
              background: "var(--card)",
              border: "1px solid var(--border)",
            }}
          />
          <Bar
            name="Net revenue"
            dataKey="revenue"
            fill="var(--accent)"
            radius={[0, 5, 5, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  ) : (
    <p className="muted panel-empty">
      Category revenue appears after sales are recorded.
    </p>
  );
}
function CountUp({ value,format }) {
  const reduce=useReducedMotion();
  const [display,setDisplay]=useState(reduce?value:0);
  useEffect(()=>{
    if(reduce)return;
    const animation=animate(0,value,{duration:.45,ease:'easeOut',onUpdate:setDisplay});
    return ()=>animation.stop();
  },[value,reduce]);
  return <span aria-label={String(format(value))}>{format(Math.round(reduce?value:display))}</span>;
}
function Metrics({ items }) {
  return (
    <div className="metric-grid">
      {items.map(([label, value, Icon, detail,raw,format]) => (
        <motion.article className="metric" key={label} initial={{opacity:0,y:5}} animate={{opacity:1,y:0}} transition={{duration:.2}}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <span>{label}</span>
            {Icon && (
              <i>
                <Icon size={18} />
              </i>
            )}
          </div>
          <strong>{typeof raw==='number' ? <CountUp value={raw} format={format}/> : typeof value==='number' ? <CountUp value={value} format={String}/> : value}</strong>
          {detail && <small>{detail}</small>}
        </motion.article>
      ))}
    </div>
  );
}
const productCols = (currency) => [
  ["Product", "name"],
  ["SKU", "sku"],
  ["Units sold", (row) => qty(row.quantity)],
  ["Net sales", (row) => price(row.revenue, currency)],
];
export function Overview({ store,pages }) {
  const [range,setRange]=useState({from:'',to:''});
  const [dates,setDates]=useState(range);
  const query = useAdmin('overview','/admin/reports?'+parameters({...range,period:'day'}));
  const caption=range.from||range.to?'Selected period':'Last 30 store days';
  const monthly = useAdmin(
    "monthly",
    "/admin/reports?" +
      parameters({
        from: today().slice(0, 4) + "-01-01",
        to: today(),
        period: "month",
      }),
  );
  const amount = (value) => price(value, store.currency);
  const canRequests=pages.includes('requests');
  const pending=useAdmin('requests','/admin/requests/history?status=pending&limit=1',canRequests);
  const showQR=store.experience.mode==='shopping'&&store.experience.shoppingBag&&store.experience.qrCheckout;
  const quickActions=[
    ['New bill','pos','',Receipt],
    ['Add product','products','?action=add',Plus],
    ['Add customer','customers','?action=add',UserRoundPlus],
    ['Scan barcode','pos','?tool=barcode',Barcode],
    ...(showQR?[['Scan QR','pos','?tool=qr',QrCode]]:[]),
    ['Shopping requests','requests','',ClipboardList],
    ['Update stock','inventory','?action=update',Boxes],
    ['Find product','products','?action=find',Search],
  ].filter(([,path])=>pages.includes(path));
  return (
    <Page
      title="Store overview"
    >
      {query.isSuccess&&<div className="admin-dashboard-today">
        <dl className="admin-overview-metric admin-sales-today">
          <dt><Wallet size={17}/>Today's sales</dt><dd>{amount(query.data.counts.todayTotal)}</dd>
        </dl>
        <dl className="admin-overview-metrics">
          <div className="admin-overview-metric"><dt><Receipt size={16}/>Today's bills</dt><dd>{query.data.counts.todaySales}</dd></div>
          <div className="admin-overview-metric"><dt><Package size={16}/>Total products</dt><dd>{query.data.counts.products}</dd></div>
          <div className="admin-overview-metric" data-warning={query.data.stock.lowStock.length>0||undefined}>
            <dt><Boxes size={16}/>Low stock</dt><dd>{query.data.stock.lowStock.length}</dd>
          </div>
          {canRequests&&pending.isSuccess&&<div className="admin-overview-metric" data-pending={pending.data.total>0||undefined}>
            <dt><ClipboardList size={16}/>Pending requests</dt><dd>{pending.data.total}</dd>
          </div>}
        </dl>
      </div>}
      <Panel title="Quick actions"><div className="admin-quick-actions">{quickActions.map(([label,path,search,Icon])=>
        <Link to={'/admin/'+path+search} key={label}><span className="admin-action-icon"><Icon size={17}/></span>{label}</Link>
      )}</div></Panel>
      <Panel title="Dashboard period"><form className="flex flex-wrap items-end gap-2" onSubmit={event=>{event.preventDefault();setRange(dates);}}>
        <Field label="From" type="date" value={dates.from} max={dates.to||undefined} onChange={event=>setDates({...dates,from:event.target.value})}/>
        <Field label="To" type="date" value={dates.to} min={dates.from||undefined} onChange={event=>setDates({...dates,to:event.target.value})}/>
        <button className="secondary">Apply dates</button><button type="button" className="text-button" onClick={()=>{const empty={from:'',to:''};setDates(empty);setRange(empty);}}>Reset</button>
      </form></Panel>
      <Data query={query}>
        {(data) => (
          <>
            <Metrics
              items={[
                [
                  "Net sales",
                  amount(data.totals.net),
                  TrendingUp,
                  caption,data.totals.net,amount,
                ],
                ["Gross revenue", amount(data.totals.gross), TrendingUp, caption,data.totals.gross,amount],
                ["Cost of goods sold", amount(data.totals.cost), Boxes, caption,data.totals.cost,amount],
                [
                  "Gross profit",
                  amount(data.totals.grossProfit),
                  Wallet,
                  caption,data.totals.grossProfit,amount,
                ],
                [
                  "Net operating profit",
                  amount(data.totals.netProfit),
                  TrendingUp,
                  caption,data.totals.netProfit,amount,
                ],
                ["Total sales",data.counts.sales,Receipt,caption],
                ["Categories", data.counts.categories, Tags],
                ["Customers", data.counts.customers, Users],
                [
                  "Operating expenses",
                  amount(data.totals.expenses),
                  Wallet,
                  caption,data.totals.expenses,amount,
                ],
              ]}
            />
            <div className="grid min-w-0 gap-4 xl:grid-cols-[1.6fr_1fr]">
              <Panel
                title="Sales & profit trend"
                aside={<span className="status active">{caption}</span>}
              >
                <Trend data={data.trend} currency={store.currency} />
              </Panel>
              <Panel title="Category revenue">
                <CategoriesChart
                  data={data.categories}
                  currency={store.currency}
                />
              </Panel>
            </div>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel
                title="Recent transactions"
                aside={
                  <Link className="text-button" to="/admin/sales">
                    View sales <ArrowUpRight size={14} />
                  </Link>
                }
              >
                <Table
                  rows={data.recent}
                  columns={[
                    ["Invoice", "number"],
                    ["Time", (row) => timestamp(row.createdAt)],
                    ["Total", (row) => amount(row.total)],
                  ]}
                />
              </Panel>
              <Panel
                title="Inventory at a glance"
                aside={
                  <Link className="text-button" to="/admin/inventory">
                    Inventory <ArrowUpRight size={14} />
                  </Link>
                }
              >
                <Metrics
                  items={[
                    ["Purchase value", amount(data.stock.purchaseValue), Boxes],
                    ["Retail value", amount(data.stock.retailValue), Boxes],
                    ["Low stock", data.stock.lowStock.length],
                    ["Out of stock", data.stock.outOfStock.length],
                    ["Expiring batches", data.stock.expiring.length],
                  ]}
                />
              </Panel>
            </div>
            <Panel title="Monthly performance">
              <Data query={monthly}>
                {(report) => (
                  <Trend
                    data={report.trend}
                    currency={store.currency}
                    compact
                  />
                )}
              </Data>
            </Panel>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel title="Best-selling products">
                <Table rows={data.best} columns={productCols(store.currency)} />
              </Panel>
              <Panel title="Slow-moving products">
                <Table rows={data.slow} columns={productCols(store.currency)} />
              </Panel>
            </div>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel title="Low stock">
                <Table
                  rows={data.stock.lowStock.slice(0, 10)}
                  columns={[
                    ["Product", "name"],
                    ["Available", (row) => qty(row.available)],
                    ["Threshold", (row) => qty(row.threshold)],
                  ]}
                />
              </Panel>
              <Panel title="Out of stock">
                <Table
                  rows={data.stock.outOfStock.slice(0, 10)}
                  columns={[
                    ["Product", "name"],
                    ["SKU", "sku"],
                  ]}
                />
              </Panel>
            </div>
            <Panel title="Expiring batches">
              <Table
                rows={data.stock.expiring.slice(0, 10)}
                columns={[
                  ["Product", (row) => row.product?.name || "—"],
                  ["Batch", "code"],
                  ["Stock", (row) => qty(row.quantity)],
                  [
                    "Expiry",
                    (row) => day(new Date(+new Date(row.expiresAt) - 1)),
                  ],
                ]}
              />
            </Panel>
          </>
        )}
      </Data>
    </Page>
  );
}
const labels = [
  ["gross", "Gross sales"],
  ["discount", "Sales discounts"],
  ["returns", "Returns excluding GST"],
  ["net", "Net sales"],
  ["tax", "GST collected net of refunds"],
  ["cost", "Cost of goods sold"],
  ["grossProfit", "Gross profit"],
  ["expenses", "Operating expenses"],
  ["netProfit", "Net operating profit"],
];
export function Reports({ store }) {
  const [range, setRange] = useState({ from: "", to: "", period: "day" });
  const [filter, setFilter] = useState(range);
  const params = parameters(filter);
  const query = useAdmin("reports", "/admin/reports?" + params);
  const amount = (value) => price(value, store.currency);
  return (
    <Page
      title="Reports & accounting"
      description="Reconcile sales, cost of goods, expenses and payment records by period."
      actions={
        <>
          <a className="secondary" href={"/api/admin/reports.csv?" + params}>
            <Download size={17} /> CSV
          </a>
          <a className="secondary" href={"/api/admin/reports.pdf?" + params}>
            <Download size={17} /> PDF
          </a>
          <button className="primary" onClick={() => window.print()}>
            <Printer size={17} /> Print
          </button>
        </>
      }
    >
      <Panel title="Report filters">
        <form
          className="flex flex-wrap items-center gap-2.5 filters-form"
          onSubmit={(event) => {
            event.preventDefault();
            setFilter(range);
          }}
        >
          <Field
            label="From"
            type="date"
            value={range.from}
            max={range.to || undefined}
            onChange={(event) =>
              setRange({ ...range, from: event.target.value })
            }
          />
          <Field
            label="To"
            type="date"
            value={range.to}
            min={range.from || undefined}
            onChange={(event) => setRange({ ...range, to: event.target.value })}
          />
          <Field label="Group by">
            <select
              value={range.period}
              onChange={(event) =>
                setRange({ ...range, period: event.target.value })
              }
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </select>
          </Field>
          <button className="primary">Apply</button>
        </form>
      </Panel>
      <Data query={query}>
        {(data) => (
          <div className="print-area report-print">
            <Panel
              title="Profit and loss"
              aside={
                <span className="muted">
                  {data.from} to {data.to}
                </span>
              }
            >
              <Table
                rows={labels.map(([key, name]) => ({
                  key,
                  name,
                  value: amount(data.totals[key]),
                }))}
                columns={[
                  ["Account", "name"],
                  ["Amount", "value"],
                ]}
              />
            </Panel>
            <Panel title="Revenue, expenses and profit">
              <Trend data={data.trend} currency={store.currency} />
              <Table
                rows={data.trend}
                columns={[
                  ["Period", "period"],
                  ["Net sales", (row) => amount(row.net)],
                  ["Expenses", (row) => amount(row.expenses)],
                  ["Operating profit", (row) => amount(row.netProfit)],
                ]}
              />
            </Panel>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel title="Category performance">
                <CategoriesChart
                  data={data.categories}
                  currency={store.currency}
                />
              </Panel>
              <Panel title="Payment breakdown">
                <Table
                  rows={Object.entries(data.breakdown).map(([key, value]) => ({
                    key,
                    value,
                  }))}
                  columns={[
                    ["Method", "key"],
                    ["Net after refunds", (row) => amount(row.value)],
                  ]}
                />
                <h3 className="subhead">Stock valuation</h3>
                <p>
                  Purchase {amount(data.stock.purchaseValue)} · Retail{" "}
                  {amount(data.stock.retailValue)}
                </p>
              </Panel>
            </div>
            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
              <Panel title="Top-selling products">
                <Table rows={data.best} columns={productCols(store.currency)} />
              </Panel>
              <Panel title="Slow-moving products">
                <Table rows={data.slow} columns={productCols(store.currency)} />
              </Panel>
            </div>
            <Panel
              title="Cash ledger"
              aside={<strong>Net {amount(data.cash.net)}</strong>}
            >
              <Table
                rows={data.cashEntries}
                columns={[
                  ["Date", (row) => timestamp(row.at)],
                  ["Type", "type"],
                  ["Reference", "reference"],
                  ["Amount", (row) => amount(row.amount)],
                ]}
              />
            </Panel>
          </div>
        )}
      </Data>
    </Page>
  );
}
