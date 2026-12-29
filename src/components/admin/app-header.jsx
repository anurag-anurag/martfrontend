export function AdminAppHeader({ title, subtitle, titleId, leading, trailing, actions, workspace = false }) {
  const Title = workspace ? 'strong' : 'h2';
  return <header className={'admin-app-header' + (workspace ? ' admin-header admin-app-header-workspace' : '')}>
    <div className="admin-app-header-start">{leading}</div>
    <div className="admin-app-header-copy">
      <Title id={titleId}>{title}</Title>
      {subtitle && <small>{subtitle}</small>}
    </div>
    <div className="admin-app-header-end">{trailing}</div>
    {actions && <div className="admin-app-header-actions">{actions}</div>}
  </header>;
}
