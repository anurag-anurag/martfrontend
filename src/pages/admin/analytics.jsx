import { StaffEmblem } from '../../components/admin/staff-emblem.jsx';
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
  Check,
  ClipboardList,
  Download,
  Package,
  Plus,
  Printer,
  RotateCcw,
  ScanLine,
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
import { Field, useAdmin, Select } from "../../components/ui/index.jsx";
import { Data, Page, Panel, Table, day, timestamp, today, useCompactAdmin } from "../../components/admin/shared.jsx";
import { AdminModuleTile, moduleForPath } from "../../components/admin/admin-icons.jsx";
import { triggerHaptic } from "../../services/platform.js";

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
function RevenueMiniChart({ data, currency }) {
  if (!data?.some(row => row.net)) return null;
  const slice = data.slice(-14);
  return (
    <div className="adm-revenue-spark" aria-label="Recent net revenue curve">
      <ResponsiveContainer width="100%" height={56}>
        <AreaChart data={slice} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
          <defs>
            <linearGradient id="adm-rev-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="var(--mod-revenue-chart)" stopOpacity=".45" />
              <stop offset="95%" stopColor="var(--mod-revenue-chart)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <Tooltip
            formatter={(value) => price(value, currency)}
            labelFormatter={(label) => String(label || '')}
            contentStyle={{
              background: "var(--card)",
              color: "var(--ink)",
              border: "1px solid var(--border)",
              borderRadius: 10,
              fontSize: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="net"
            stroke="var(--mod-revenue-chart)"
            fill="url(#adm-rev-grad)"
            strokeWidth={2.4}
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
export function Overview({ store,pages,quality }) {
  const compactAdmin = useCompactAdmin();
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
    ...(showQR?[['Scan pass barcode','pos','?tool=pass-barcode',ScanLine]]:[]),
    ['Shopping requests','requests','',ClipboardList],
    ['Update stock','inventory','?action=update',Boxes],
    ['Find product','products','?action=find',Search],
  ].filter(([,path])=>pages.includes(path));
  const dateBadge = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const recentTrend = query.data?.trend || [];
  const canSales = pages.includes('sales');
  const canProducts = pages.includes('products');
  const canInventory = pages.includes('inventory');
  const canReports = pages.includes('reports');
  const MetricWrap = ({ to, children, ...props }) => to
    ? <Link to={to} onClick={() => triggerHaptic('selection')} {...props}>{children}</Link>
    : <div {...props}>{children}</div>;
  const quickActionsPanel = (
    <Panel title="Quick actions">
      <div className="admin-quick-actions">
        {quickActions.map(([label, path, search, Icon]) => (
          <Link to={'/admin/' + path + search} key={label} onClick={() => compactAdmin && triggerHaptic('selection')}>
            {compactAdmin
              ? <AdminModuleTile module={moduleForPath(path)} icon={Icon} size={17} />
              : <span className="admin-action-icon"><Icon size={17}/></span>}
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </div>
    </Panel>
  );
  return (
    <Page
      title="Store overview"
    >
      {compactAdmin && (
        <div className="adm-welcome-strip">
          <div className="min-w-0">
            <h2>{store.name}</h2>
            <p>Live store pulse & operations</p>
          </div>
          <span className="adm-date-pill">{dateBadge}</span>
        </div>
      )}
      {compactAdmin && quickActionsPanel}
      {query.isSuccess&&<div className="admin-dashboard-today">
        <div className="admin-overview-metric admin-sales-today">
          {compactAdmin ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <dl className="grid gap-1 min-w-0">
                  <dt className="whitespace-nowrap"><Wallet size={17}/>Today's sales</dt>
                  <dd className="whitespace-nowrap">{amount(query.data.counts.todayTotal)}</dd>
                </dl>
                {canReports && (
                  <Link className="adm-revenue-action shrink-0" to="/admin/reports" onClick={() => triggerHaptic('selection')}>
                    Reports <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                )}
              </div>
              <RevenueMiniChart data={recentTrend} currency={store.currency} />
            </>
          ) : (
            <>
              <StaffEmblem quality={quality}/>
              <dl className="grid gap-1"><dt><Wallet size={17}/>Today's sales</dt><dd>{amount(query.data.counts.todayTotal)}</dd></dl>
            </>
          )}
        </div>
        <dl className="admin-overview-metrics">
          <MetricWrap to={canSales ? '/admin/sales' : undefined} className="admin-overview-metric" data-module="pos">
            <dt><span>Today's bills</span><Receipt size={16}/></dt>
            <dd>{query.data.counts.todaySales}</dd>
          </MetricWrap>
          <MetricWrap to={canProducts ? '/admin/products' : undefined} className="admin-overview-metric" data-module="products">
            <dt><span>Total products</span><Package size={16}/></dt>
            <dd>{query.data.counts.products}</dd>
          </MetricWrap>
          <MetricWrap to={canInventory ? '/admin/inventory' : undefined} className="admin-overview-metric" data-module="inventory" data-warning={query.data.stock.lowStock.length>0||undefined}>
            <dt><span>Low stock</span><Boxes size={16}/></dt>
            <dd>{query.data.stock.lowStock.length}</dd>
          </MetricWrap>
          {canRequests&&pending.isSuccess&&(
            <MetricWrap to="/admin/requests" className="admin-overview-metric" data-module="requests" data-pending={pending.data.total>0||undefined}>
              <dt><span>Pending requests</span><ClipboardList size={16}/></dt>
              <dd>{pending.data.total}</dd>
            </MetricWrap>
          )}
        </dl>
      </div>}
      {!compactAdmin && quickActionsPanel}
      <Panel
        title="Dashboard period"
        aside={<span className={'status ' + (range.from || range.to ? 'active' : 'archived')}>{caption}</span>}
      >
        <form
          className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,14rem)_auto] sm:items-end"
          onSubmit={event => { event.preventDefault(); setRange(dates); }}
        >
          <Field label="From" type="date" value={dates.from} max={dates.to || undefined} onChange={event => setDates({ ...dates, from: event.target.value })} />
          <Field label="To" type="date" value={dates.to} min={dates.from || undefined} onChange={event => setDates({ ...dates, to: event.target.value })} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="primary"><Check size={16} aria-hidden="true" />Apply</button>
            <button
              type="button"
              className="secondary"
              disabled={!dates.from && !dates.to && !range.from && !range.to}
              onClick={() => {
                const empty = { from: '', to: '' };
                setDates(empty);
                setRange(empty);
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />Reset
            </button>
          </div>
        </form>
      </Panel>
      <Data query={query} loading="overview">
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
                {compactAdmin ? (
                  data.recent.length ? (
                    <div className="adm-compact-list">
                      {data.recent.map((row) => (
                        <div className="adm-compact-row" key={row._id || row.number}>
                          <div className="min-w-0">
                            <strong className="block truncate">{row.number}</strong>
                            <small className="muted">{timestamp(row.createdAt)}</small>
                          </div>
                          <strong className="tabular-nums">{amount(row.total)}</strong>
                        </div>
                      ))}
                    </div>
                  ) : <p className="muted panel-empty">No recent transactions yet.</p>
                ) : (
                  <Table
                    rows={data.recent}
                    columns={[
                      ["Invoice", "number"],
                      ["Time", (row) => timestamp(row.createdAt)],
                      ["Total", (row) => amount(row.total)],
                    ]}
                  />
                )}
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
              <Data query={monthly} loading="chart">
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
  const compactAdmin = useCompactAdmin();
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
          className="grid gap-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,13rem)_minmax(0,11rem)_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            if (compactAdmin) triggerHaptic('selection');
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
            <Select
              value={range.period}
              onChange={(event) =>
                setRange({ ...range, period: event.target.value })
              }
            >
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
              <option value="year">Year</option>
            </Select>
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" className="primary"><Check size={16} aria-hidden="true" />Apply</button>
            <button
              type="button"
              className="secondary"
              disabled={!range.from && !range.to && range.period === "day" && !filter.from && !filter.to && filter.period === "day"}
              onClick={() => {
                const empty = { from: "", to: "", period: "day" };
                setRange(empty);
                setFilter(empty);
              }}
            >
              <RotateCcw size={16} aria-hidden="true" />Reset
            </button>
          </div>
        </form>
      </Panel>
      <Data query={query} loading="reports">
        {(data) => (
          <div className="print-area report-print grid gap-4">
            {compactAdmin && (
              <div className="adm-report-summary-grid">
                <div className="adm-report-summary-card" data-module="reports">
                  <small>Net sales</small>
                  <strong>{amount(data.totals.net)}</strong>
                </div>
                <div className="adm-report-summary-card" data-module="pos">
                  <small>Net profit</small>
                  <strong>{amount(data.totals.netProfit)}</strong>
                </div>
                <div className="adm-report-summary-card" data-module="inventory">
                  <small>Expenses</small>
                  <strong>{amount(data.totals.expenses)}</strong>
                </div>
                <div className="adm-report-summary-card" data-module="products">
                  <small>GST collected</small>
                  <strong>{amount(data.totals.tax)}</strong>
                </div>
              </div>
            )}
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
