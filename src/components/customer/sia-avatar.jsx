import { activeArtwork, useCreativeStorefront } from '../../hooks/creative.js';
import { CampaignArtwork } from './campaign-artwork.jsx';

export function SiaAvatar({ state = 'idle', compact = false }) {
  // The kiosk fetches the manifest once. Avatar instances only read that cached result.
  const { data } = useCreativeStorefront(false);
  const artwork = activeArtwork(data?.sia);
  return <span className={'sia-avatar' + (compact ? ' sia-avatar-mini' : '')}
    data-sia-state={state} aria-hidden="true">
    {artwork ? <CampaignArtwork artwork={artwork} className="size-full object-cover" sizes={compact ? '40px' : '112px'}/> :
      <picture className="block size-full">
        <source type="image/webp" srcSet="/media/storefront/sia-robot-96.webp 96w, /media/storefront/sia-robot-224.webp 224w"
          sizes={compact ? '40px' : '112px'}/>
        <img className="size-full rounded-full object-cover" src="/media/storefront/sia-robot.jpg" alt=""
          width="112" height="112" decoding="async"/>
      </picture>}
  </span>;
}
