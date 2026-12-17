export function SuryaSpinner({ size = 'md', label = 'Loading…', compact = false, className = '' }) {
  const sizes = {
    xs: 'size-6',
    sm: 'size-8',
    md: 'size-11',
    lg: 'size-14',
  };
  const emblemSizes = {
    xs: 'size-3.5',
    sm: 'size-4.5',
    md: 'size-6',
    lg: 'size-8',
  };
  const outer = sizes[size] || sizes.md;
  const inner = emblemSizes[size] || emblemSizes.md;

  return (
    <div
      className={['surya-spinner', className].filter(Boolean).join(' ')}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <span className={`surya-spinner-orb ${outer}`} aria-hidden="true">
        <span className="surya-spinner-ring" />
        <img
          src="/media/surya-sun.svg"
          alt=""
          className={`surya-spinner-sun ${inner}`}
          draggable={false}
        />
      </span>
      {!compact && label ? <span className="surya-spinner-label">{label}</span> : null}
      {compact ? <span className="sr-only">{label}</span> : null}
    </div>
  );
}
