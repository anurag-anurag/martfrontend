import { motion } from 'framer-motion';
import { price } from '../../services/api.js';
import { StoreAmount } from './storefront-visuals.jsx';
import { phrase } from '../../utils/kiosk.js';

export function RetailPrice({quote,currency,locale='en',animated=false,compact=false,showSavings=true}) {
  if(!quote)return null;
  const amount=value=>price(value,currency,locale);
  return <span className="grid gap-1">
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <strong className={compact?'text-sm font-bold':'font-display text-xl font-bold leading-tight sm:text-[1.45rem]'}><StoreAmount value={amount(quote.net)} enabled={animated}/></strong>
      {quote.savings>0&&<del aria-label={phrase(locale,'Original MRP ','मूल एमआरपी ')+amount(quote.original)} className="text-xs text-muted">{amount(quote.original)}</del>}
    </span>
      {showSavings&&quote.savings>0&&<motion.span key={quote.savings} initial={animated?{opacity:0,y:3}:false} animate={{opacity:1,y:0}} className="retail-savings w-fit text-xs font-semibold text-accent-text">{phrase(locale,'Save ','बचत ')}{amount(quote.savings)}</motion.span>}
  </span>;
}
export function OfferBadge({quote,locale='en',animated}) {
  if(!quote?.savings)return null;
  return <motion.span initial={animated?{opacity:0,y:-4}:false} animate={{opacity:1,y:0}} className="offer-badge">
    {quote.percent>0?quote.percent+'% '+phrase(locale,'OFF','छूट'):phrase(locale,'Offer','ऑफ़र')}
  </motion.span>;
}

