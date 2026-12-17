import { categoryArt } from '../../constants/creative-art.js';
import { CampaignArtwork } from './campaign-artwork.jsx';

const collections = {
  grocery: 'grocery', groceries: 'grocery',
  jewellery: 'jewellery', jewelry: 'jewellery',
  cosmetics: 'cosmetics',
};

export function CategoryArtwork({ row, categories, artwork }) {
  const collection = Object.hasOwn(collections, row.slug) && collections[row.slug];
  const illustration = Object.hasOwn(categoryArt, row.slug);
  const fallback = '/media/' + (row.icon || categories.find(parent => parent._id === row.parent)?.icon || 'misc') + '.svg';
  const path = collection ? '/media/storefront/' + collection : illustration && '/media/storefront/categories/' + row.slug;
  return <span className="retail-category-art relative block w-full overflow-hidden">
    {artwork ? <CampaignArtwork artwork={artwork} sizes="180px"/> : path ?
      <picture>
        <source srcSet={path + (collection ? '-small.webp' : '.webp')} type="image/webp"/>
        <img src={path + '.jpg'} alt="" width="384" height="342" loading="lazy" decoding="async"/>
      </picture> :
      <img src={row.image || fallback} alt="" width="256" height="256" loading="lazy" decoding="async"/>}
  </span>;
}
