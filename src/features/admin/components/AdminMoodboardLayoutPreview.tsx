import { useMemo } from 'react';
import { FaHome } from 'react-icons/fa';
import type { MoodboardItem } from '../../../systems/homepage/discover/KineticMoodboard';
import { DISCOVERY_SUBCATEGORIES } from '../../../systems/homepage/discover/discovery-taxonomy';

type AdminSubcategoryTile = { id: string; marketplaceCategoryId?: string; title: string; image: string; imageJxl?: string; alt: string; isActive?: boolean };
type Props = {
  items: (MoodboardItem & { dbId?: string })[];
  subcategories?: AdminSubcategoryTile[];
  hiddenMarketIds?: string[];
  onReactivateCategory?: (id: string) => void;
  onItemClick?: (item: MoodboardItem) => void;
  onAddCategory?: () => void;
  onOpenManual?: () => void;
  onReturn?: () => void;
};
const BOARD_COUNT = 64;
function seededRandom(seed: number) {
  let value = seed;
  return () => { value = (value * 16807) % 2147483647; return (value - 1) / 2147483646; };
}
function homepagePool(items: (MoodboardItem & { dbId?: string })[], subcategories: AdminSubcategoryTile[]) {
  const dynamicSubs = items.flatMap((market) => subcategories
    .filter((sub) => sub.isActive !== false && sub.marketplaceCategoryId === market.dbId)
    .map((sub) => ({ id: market.id + '-' + sub.id, image: sub.image, imageJxl: sub.imageJxl, alt: sub.alt, category: market.category, title: sub.title } as MoodboardItem)));
  const fallbackSubs = subcategories.length ? [] : items.flatMap((market) =>
    (DISCOVERY_SUBCATEGORIES[market.id] || []).map((sub) => ({ id: market.id + '-' + sub.id, image: sub.image, imageJxl: sub.imageJxl, alt: sub.alt, category: market.category, title: sub.title } as MoodboardItem)));
  const pool = Array.from(new Map([...items, ...(subcategories.length ? dynamicSubs : fallbackSubs)].map((item) => [item.id, item])).values());
  const random = seededRandom(29);
  for (let i = pool.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  return pool;
}
export default function AdminMoodboardLayoutPreview({ items, subcategories = [], hiddenMarketIds = [], onReactivateCategory, onItemClick, onAddCategory, onOpenManual, onReturn }: Props) {
  const pool = useMemo(() => homepagePool(items, subcategories), [items, subcategories]);
  const tiles = pool.slice(0, BOARD_COUNT - 1);
  return (
    <div className="admin-moodboard-layout-preview">
      <div className="admin-moodboard-floating-actions">
        <button type="button" className="admin-moodboard-home-button" onClick={onReturn} aria-label="Return to Admin dashboard" title="Home"><FaHome aria-hidden="true" /></button>
        {onOpenManual && <button type="button" className="admin-moodboard-home-button" onClick={onOpenManual} aria-label="Open Moodboard manual" title="Moodboard manual">Manual</button>}
      </div>
      <div className="admin-moodboard-layout-preview__scroll">
        <div className="admin-moodboard-layout-preview__board" role="grid" aria-label="Moodboard category layout" style={{ gridTemplateColumns: 'repeat(8, 230px)', gridTemplateRows: 'repeat(8, 290px)' }}>
          <button type="button" role="gridcell" className="admin-moodboard-layout-preview__add-category" onClick={onAddCategory} aria-label="Add category"><span>+</span><small>Category</small></button>
          {tiles.map((item, index) => (
            <button type="button" role="gridcell" key={item.id} className={'admin-moodboard-layout-preview__tile' + (hiddenMarketIds.includes(item.id) ? ' is-hidden' : '')}
              onClick={() => {
                if (hiddenMarketIds.includes(item.id)) { onReactivateCategory?.(item.id); return; }
                onItemClick?.(items.find((market) => market.id === item.id) || items.find((market) => item.id.startsWith(market.id + '-')) || item);
              }} aria-label={item.category + ': ' + item.title}>
              <picture><source srcSet={item.imageJxl} type="image/jxl" /><img src={item.image} alt={item.alt} draggable={false} loading={index < 8 ? 'eager' : 'lazy'} /></picture>
              <span>{item.category}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
