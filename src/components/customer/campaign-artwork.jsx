export function CampaignArtwork({ artwork, className, sizes = '50vw', highPriority = false }) {
  return <picture>
    {artwork.mobile && <>
      <source type="image/webp" media="(max-width: 639px)" srcSet={artwork.mobile.thumbnail}/>
      <source media="(max-width: 639px)" srcSet={artwork.mobile.fallback}/>
    </>}
    <source type="image/webp" srcSet={artwork.thumbnailWidth < artwork.width ?
      artwork.thumbnail + ' ' + artwork.thumbnailWidth + 'w, ' + artwork.url + ' ' + artwork.width + 'w' : artwork.url} sizes={sizes}/>
    <img className={className} src={artwork.fallback} alt="" width={artwork.width} height={artwork.height}
      fetchPriority={highPriority ? 'high' : undefined} loading={highPriority ? 'eager' : 'lazy'} decoding="async"/>
  </picture>;
}
