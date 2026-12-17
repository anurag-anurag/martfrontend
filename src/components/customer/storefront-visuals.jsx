import { motion, useReducedMotion } from 'framer-motion';

// Adapted from the Animate UI Sun icon using the existing Motion runtime.
export function AnimatedSun({ enabled }) {
  return <svg className="sun-icon" aria-hidden="true" width="19" height="19" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <circle cx="12" cy="12" r="4"/>
    {Array.from({length: 8}, (_, index) => <g key={index} transform={`rotate(${index * 45} 12 12)`}>
      <motion.path d="M12 2v2" initial={false}
        animate={enabled ? { opacity: [1, .45, 1], y: [0, -1, 0] } : { opacity: 1, y: 0 }}
        transition={{ delay: enabled ? index * .025 : 0, duration: enabled ? .35 : 0 }}/>
    </g>)}
  </svg>;
}

export function StoreAmount({ value, enabled }) {
  const reduced = useReducedMotion();
  return <motion.span className="store-amount" key={enabled && !reduced ? value : 'amount'}
    initial={enabled && !reduced ? { opacity: .64, y: 3 } : false}
    animate={{ opacity: 1, y: 0 }} transition={{ duration: enabled && !reduced ? .2 : 0 }}>
    {value}
  </motion.span>;
}

// Adapted from the shadcn/ui Skeleton primitive with the store's own shimmer.
export function StoreShimmer({ className = '' }) {
  return <span data-slot="skeleton" aria-hidden="true" className={`store-shimmer ${className}`}/>;
}

export function StoreSkeleton({ type = 'products', count = 4, label = 'Loading products…' }) {
  return <section className={`store-loading store-loading-${type}`} role="status" aria-busy="true">
    <span className="sr-only">{label}</span>
    {Array.from({length: count}, (_, index) => <div key={index} className="store-loading-cell" aria-hidden="true">
      <StoreShimmer className="store-loading-photo"/>
      <StoreShimmer className="store-loading-line"/>
      {type !== 'categories' && <StoreShimmer className="store-loading-short"/>}
    </div>)}
  </section>;
}
