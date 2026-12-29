import '../../styles/admin-loading.css';
import { isNativeAdmin } from '../../services/admin-native.js';

const VIEWS = {
  '/admin': ['Dashboard', 'overview'],
  '/admin/products': ['Products', 'products'],
  '/admin/categories': ['Categories', 'categories'],
  '/admin/inventory': ['Inventory', 'inventory'],
  '/admin/suppliers': ['Suppliers', 'suppliers'],
  '/admin/purchases': ['Purchases', 'purchases'],
  '/admin/generation': ['3D generation', 'generation'],
  '/admin/pos': ['Point of sale', 'pos'],
  '/admin/requests': ['Shopping requests', 'request-cards'],
  '/admin/sales': ['Sales & returns', 'sales'],
  '/admin/customers': ['Customers', 'customers'],
  '/admin/cash': ['Daily cash', 'metrics'],
  '/admin/reports': ['Reports', 'reports'],
  '/admin/expenses': ['Expenses', 'expenses'],
  '/admin/audit': ['Audit trail', 'audit'],
  '/admin/staff': ['Staff', 'staff'],
  '/admin/settings': ['Store settings', 'form'],
  '/admin/settings/customer-experience': ['Customer Experience', 'switches'],
  '/admin/settings/customer-shopping': ['Customer Experience', 'switches'],
  '/admin/settings/notifications': ['Customer Experience', 'switches'],
  '/admin/settings/branding': ['Customer Experience', 'switches'],
  '/admin/creative-studio': ['Creative Studio', 'media-cards'],
  '/admin/more': ['More', 'menu'],
};

const COLUMNS = {
  products: ['check', 'product', 'text', 'price', 'stock', 'badge', 'actions'],
  trash: ['copy', 'date', 'button'],
  categories: ['product', 'text', 'text', 'number', 'badge', 'actions'],
  inventory: ['product', 'copy', 'number', 'date', 'badge', 'actions'],
  suppliers: ['copy', 'text', 'text', 'badge', 'actions'],
  purchases: ['copy', 'date', 'text', 'price', 'badge', 'actions'],
  sales: ['copy', 'date', 'copy', 'badge', 'price', 'number', 'actions'],
  customers: ['copy', 'text', 'number', 'price', 'badge', 'actions'],
  expenses: ['date', 'copy', 'text', 'price', 'actions'],
  audit: ['date', 'text', 'text', 'text', 'reference'],
  reports: ['text', 'price', 'price'],
  staff: ['copy', 'text', 'badge', 'badge', 'actions'],
  ledger: ['date', 'copy', 'price', 'price', 'actions'],
  'request-table': ['copy', 'date', 'badge', 'price', 'actions'],
  records: ['copy', 'text', 'date', 'badge', 'actions'],
};

const CHART_BARS = [31, 48, 38, 61, 53, 74, 64, 86, 72, 92, 79, 100];

function repeat(count, render) {
  return Array.from({ length: count }, (_, index) => render(index));
}

function Shape({ kind = 'line', width }) {
  return <span className={`adm-skeleton adm-skeleton-${kind}`} style={width ? { '--skeleton-width': width } : undefined}/>;
}

function Copy({ width = '74%', secondary = '47%' }) {
  return <span className="adm-skeleton-copy"><Shape width={width}/><Shape kind="subline" width={secondary}/></span>;
}

function Actions({ count = 3 }) {
  return <span className="adm-skeleton-actions">{repeat(count, index => <Shape key={index} kind="icon"/>)}</span>;
}

function TableCell({ type, index }) {
  if (type === 'product') return <span className="adm-skeleton-identity"><Shape kind="thumb"/><Copy width={index % 2 ? '91%' : '77%'}/></span>;
  if (type === 'copy') return <Copy width={index % 2 ? '91%' : '74%'}/>;
  if (type === 'price' || type === 'stock') return <span className="adm-skeleton-copy">
    <Shape kind="value" width={type === 'stock' ? '3rem' : '3.7rem'}/>
    {type === 'stock' ? <Shape kind="pill" width="4.1rem"/> : <Shape kind="subline" width="2.6rem"/>}
  </span>;
  if (type === 'actions') return <Actions/>;
  if (type === 'badge') return <Shape kind="pill" width="3.6rem"/>;
  if (type === 'button') return <Shape kind="button" width="5rem"/>;
  if (type === 'check') return <Shape kind="check"/>;
  if (type === 'number') return <Shape width="2rem"/>;
  return <Shape width={type === 'date' ? '5.5rem' : index % 2 ? '72%' : '58%'}/>;
}

function RecordTable({ variant, count }) {
  const columns = COLUMNS[variant] || COLUMNS.records;
  return <div className="adm-skeleton-table-wrap">
    <table className="data-table adm-skeleton-table" data-skeleton-table={variant}>
      <thead><tr>{columns.map((type, index) => <th key={index} data-column={type}>
        {type === 'check' ? <Shape kind="check"/> : !['actions', 'button'].includes(type) && <Shape kind="subline" width={type === 'product' || type === 'copy' ? '4.4rem' : '2.8rem'}/>}
      </th>)}</tr></thead>
      <tbody>{repeat(count, index => <tr key={index}>
        {columns.map((type, column) => <td key={column} data-column={type}><TableCell type={type} index={index}/></td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function ProductCards({ count }) {
  return <div className="adm-skeleton-product-list">
    <div className="adm-skeleton-toolbar adm-skeleton-list-meta">
      <span className="adm-skeleton-identity"><Shape kind="check"/><Shape width="3.4rem"/></span><Shape width="3rem"/>
    </div>
    <div className="adm-skeleton-product-grid">{repeat(count, index => <div className="adm-skeleton-product-card" key={index}>
      <div className="adm-skeleton-product-main">
        <Shape kind="photo"/>
        <div className="adm-skeleton-copy">
          <div className="adm-skeleton-toolbar adm-skeleton-product-title"><Shape kind="title" width={index % 2 ? '65%' : '54%'}/><Shape kind="pill" width="4rem"/></div>
          <Shape kind="subline" width={index % 2 ? '75%' : '65%'}/>
          <div className="adm-skeleton-toolbar"><Shape kind="value" width="2.9rem"/><Shape kind="subline" width="2.6rem"/><Shape kind="subline" width="2.4rem"/></div>
        </div>
      </div>
      <div className="adm-skeleton-product-actions">
        {repeat(3, action => <Shape key={action} kind="button"/>)}<Shape kind="icon"/>
      </div>
    </div>)}</div>
  </div>;
}

function CompactRecords({ count, variant }) {
  return <div className="adm-skeleton-record-grid" data-records={variant}>
    {repeat(count, index => <div className="adm-skeleton-record-card" key={index}>
      <div className="adm-skeleton-toolbar"><Copy width={index % 2 ? '83%' : '67%'}/><Shape kind="pill" width="4.2rem"/></div>
      <div className="adm-skeleton-toolbar"><Shape kind="subline" width="36%"/><Shape kind="value" width="3.6rem"/></div>
      <Actions count={2}/>
    </div>)}
  </div>;
}

function ShortRows({ count, variant }) {
  return <div className="adm-skeleton-short-list" data-rows={variant}>
    {repeat(count, index => <div className="adm-skeleton-short-row" key={index}>
      <Shape kind={variant === 'notices' ? 'avatar' : 'thumb'}/>
      <Copy width={index % 2 ? '68%' : '79%'}/>
      <div className="adm-skeleton-toolbar">
        {variant === 'pos-items' && <Shape kind="value" width="2.8rem"/>}
        <Shape kind={variant === 'notices' ? 'subline' : 'icon'} width={variant === 'notices' ? '2.6rem' : undefined}/>
      </div>
    </div>)}
  </div>;
}

function Metrics({ count = 4 }) {
  return <div className="adm-skeleton-metrics">
    {repeat(count, index => <div className="adm-skeleton-metric" key={index}>
      <div className="adm-skeleton-toolbar"><Shape width="52%"/><Shape kind="icon"/></div>
      <Shape kind="value" width={index % 2 ? '50%' : '40%'}/>
      <Shape kind="subline" width="59%"/>
    </div>)}
  </div>;
}

function Chart({ bars = false }) {
  return <div className="adm-skeleton-panel adm-skeleton-chart">
    <div className="adm-skeleton-toolbar"><Shape kind="title" width="8rem"/><Shape kind="pill" width="3.75rem"/></div>
    <div className="adm-skeleton-plot">
      {bars ? CHART_BARS.map(height => <Shape key={height} kind="bar" width={height+'%'}/>) : <Shape kind="area"/>}
    </div>
    <div className="adm-skeleton-axis">{repeat(6, index => <Shape key={index} kind="subline" width="1.5rem"/>)}</div>
  </div>;
}

function Fields({ count = 6 }) {
  return <div className="adm-skeleton-panel">
    <Shape kind="title" width="9rem"/>
    <div className="adm-skeleton-fields">
      {repeat(count, index => <div key={index} className="adm-skeleton-copy">
        <Shape kind="subline" width={index % 2 ? '5.6rem' : '4.2rem'}/>
        <Shape kind="input"/>
      </div>)}
    </div>
    <Shape kind="button" width="6.5rem"/>
  </div>;
}

function MediaCards({ count, media }) {
  return <div className="adm-skeleton-media-grid">
    {repeat(count, index => <div key={index} className="adm-skeleton-panel">
      {media && <Shape kind="media"/>}
      <Copy width={index % 2 ? '75%' : '60%'}/>
      <div className="adm-skeleton-toolbar"><Shape kind="button" width="5rem"/><Shape kind="button" width="4rem"/></div>
    </div>)}
  </div>;
}

function LoadingContent({ variant, count }) {
  switch (variant) {
    case 'products':
      return <><div className="adm-skeleton-desktop"><RecordTable variant="products" count={count}/></div><div className="adm-skeleton-compact"><ProductCards count={count}/></div></>;
    case 'inventory':
      return <><Metrics count={3}/><div className="adm-skeleton-desktop"><RecordTable variant="inventory" count={count}/></div><div className="adm-skeleton-compact"><CompactRecords variant={variant} count={count}/></div></>;
    case 'overview':
      return <><Metrics count={6}/><div className="adm-skeleton-dashboard-charts"><Chart/><Chart bars/></div></>;
    case 'reports':
      return <><div className="adm-skeleton-compact"><Metrics/></div><RecordTable variant="reports" count={count}/></>;
    case 'metrics':
      return <Metrics count={count}/>;
    case 'chart':
      return <Chart/>;
    case 'form':
      return <Fields/>;
    case 'switches':
      return <div className="adm-skeleton-panel adm-skeleton-switches">
        {repeat(4, index => <div className="adm-skeleton-toolbar" key={index}><Copy/><Shape kind="pill" width="2.6rem"/></div>)}
      </div>;
    case 'pos':
      return <div className="adm-skeleton-pos">
        <div className="adm-skeleton-panel"><Shape kind="title" width="7rem"/><Shape kind="input"/><ShortRows variant="pos-items" count={4}/></div>
        <div className="adm-skeleton-panel"><Shape kind="title" width="7rem"/><Shape kind="input"/><ShortRows variant="receipt-lines" count={2}/><Shape kind="button"/></div>
      </div>;
    case 'receipt':
      return <div className="adm-skeleton-panel adm-skeleton-receipt">
        <Shape kind="title" width="9rem"/><Shape width="5rem"/><ShortRows variant="receipt-lines" count={3}/>
        <div className="adm-skeleton-toolbar"><Shape width="3.5rem"/><Shape kind="value" width="4.5rem"/></div>
      </div>;
    case 'notices':
    case 'pos-items':
    case 'customer-options':
    case 'menu':
      return <ShortRows variant={variant} count={count}/>;
    case 'generation':
      return <><Fields count={2}/><CompactRecords variant={variant} count={3}/></>;
    case 'request-cards':
      return <CompactRecords variant={variant} count={count}/>;
    case 'media-cards':
    case 'text-cards':
      return <MediaCards count={Math.min(count, 6)} media={variant === 'media-cards'}/>;
    default:
      return <><div className="adm-skeleton-desktop"><RecordTable variant={variant} count={count}/></div><div className="adm-skeleton-compact"><CompactRecords variant={variant} count={count}/></div></>;
  }
}

export function AdminLoading({ variant = 'records', count = 5, label = 'Loading' }) {
  return <div className="admin-loading" data-admin-loading={variant} role="status" aria-label={label} aria-busy="true">
    <div className="adm-skeleton-stack" aria-hidden="true"><LoadingContent variant={variant} count={count}/></div>
  </div>;
}

function PageToolbar({ variant }) {
  if (['overview', 'form', 'switches', 'pos', 'menu', 'generation'].includes(variant)) return null;
  if (variant === 'products') return <div className="adm-skeleton-stack" aria-hidden="true">
    <div className="adm-skeleton-desktop">
      <div className="adm-skeleton-toolbar adm-skeleton-panel-heading"><Shape kind="title" width="8.5rem"/><Shape kind="button" width="5rem"/></div>
      <div className="adm-skeleton-toolbar adm-skeleton-filters"><Shape kind="input"/><Shape kind="input"/><Shape kind="input"/></div>
    </div>
    <div className="adm-skeleton-compact">
      <div className="adm-skeleton-toolbar adm-skeleton-mobile-filters"><Shape kind="input"/><Shape kind="button" width="4.1rem"/></div>
      <Shape kind="input"/>
      <div className="adm-skeleton-toolbar adm-skeleton-filter-pills">{repeat(3, index => <Shape key={index} kind="pill" width="4.6rem"/>)}</div>
    </div>
  </div>;
  if (variant === 'media-cards') return <div className="adm-skeleton-toolbar adm-skeleton-media-tabs" aria-hidden="true">
    {repeat(4, index => <Shape key={index} kind="button" width="5.5rem"/>)}
  </div>;
  return <div className="adm-skeleton-toolbar adm-skeleton-filters" aria-hidden="true">
    <Shape kind="input"/><Shape kind="input"/><Shape kind="input"/>
  </div>;
}

function Shell({ children }) {
  return <div className="adm-skeleton-workspace">
    <div className="adm-skeleton-sidebar" aria-hidden="true">
      <div className="adm-skeleton-identity adm-skeleton-brand"><Shape kind="avatar"/><Shape width="7rem"/></div>
      {repeat(3, group => <div className="adm-skeleton-links" key={group}>
        <Shape kind="subline" width="3.3rem"/>
        {repeat(3, item => <div className={'adm-skeleton-identity'+(!group && item === 1 ? ' adm-skeleton-active-nav' : '')} key={item}><Shape kind="icon"/><Shape width={item % 2 ? '6rem' : '4.3rem'}/></div>)}
      </div>)}
    </div>
    <div className="adm-skeleton-workspace-body">
      <div className="adm-skeleton-topbar" aria-hidden="true">
        <div className="adm-skeleton-identity"><Shape kind="avatar"/><Copy width="7.5rem" secondary="4rem"/></div>
        <div className="adm-skeleton-toolbar"><Shape kind="input" width="11rem"/><Shape kind="icon"/><Shape kind="icon"/><Shape kind="avatar"/></div>
      </div>
      {children}
    </div>
    <div className="adm-skeleton-dock" aria-hidden="true">{repeat(5, index => <div className="adm-skeleton-copy" key={index}><Shape kind="icon"/><Shape kind="subline" width="1.55rem"/></div>)}</div>
  </div>;
}

export function AdminPageLoading({ path, shell = false }) {
  const cleanPath = path.replace(/\/+$/, '');
  if (cleanPath === '/admin/login') {
    return <div className="admin-loading adm-skeleton-login" role="status" aria-label="Loading sign in" aria-busy="true">
      <div aria-hidden="true"><Fields count={2}/></div>
    </div>;
  }
  const [title, variant] = VIEWS[cleanPath] || ['Admin', 'records'];
  const page = <div className="admin-loading admin-page-loading">
    <div className="adm-skeleton-page-heading">
      <h1>{title}</h1>
      <div className="adm-skeleton-toolbar adm-skeleton-page-actions" aria-hidden="true">
        {variant === 'products' && <><Shape kind="button" width="5.5rem"/><Shape kind="button" width="5.5rem"/></>}
        <Shape kind="button" width="6.25rem"/>
      </div>
    </div>
    <div className={['overview', 'metrics', 'pos', 'form', 'switches', 'generation'].includes(variant) ? 'adm-skeleton-stack' : 'adm-skeleton-panel'}>
      <PageToolbar variant={variant}/>
      <AdminLoading variant={variant} label={`Loading ${title.toLowerCase()}`}/>
    </div>
  </div>;
  return shell ? <div className="admin-loading" data-skeleton-native={isNativeAdmin() || undefined}><Shell>{page}</Shell></div> : page;
}
