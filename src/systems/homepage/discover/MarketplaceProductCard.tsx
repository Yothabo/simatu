import React from 'react';
import SharedImage from '../../../shared/components/SharedImage';
import './marketplace-product-card.css';

export type MarketplaceProductCardRecord = {
  id: string;
  name: string;
  price?: number | null;
  image_url?: string | null;
};

type Props = {
  product: MarketplaceProductCardRecord;
  onClick: () => void;
  className?: string;
};

/** Keep catalogue card titles to the product identity; pack size and presentation belong in specifications. */
export function getMarketplaceCardName(name: string): string {
  return name
    .trim()
    .replace(/\s+\d+(?:[.,]\d+)?\s*(?:ml|l|g|kg|mg|mcg|oz|fl\s*oz|pieces?|pcs?|tablets?|capsules?|count)\\.?$/i, '')
    .replace(/\s+(?:lotion|cream|gel|serum|ointment|solution|suspension)\s*$/i, '')
    .replace(/[\s,|/–—-]+$/, '')
    .trim();
}

const formatMarketplaceCardPrice = (price?: number | null) =>
  new Intl.NumberFormat('en-ZA', {
    style: 'currency',
    currency: 'ZAR',
    maximumFractionDigits: 0,
  }).format(Number(price) || 0);

/** Shared product-card presentation for discovery listings and related items. */
export default function MarketplaceProductCard({
  product,
  onClick,
  className = '',
}: Props) {
  const displayName = getMarketplaceCardName(product.name) || product.name.trim();

  return (
    <button
      type="button"
      className={['kinetic-moodboard__product-card', className].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-label={'View ' + displayName}
    >
      <div className="kinetic-moodboard__product-image">
        {product.image_url ? (
          <SharedImage src={product.image_url} alt={displayName} loading="lazy" decoding="async" />
        ) : (
          <div className="kinetic-moodboard__product-image-fallback" aria-hidden="true" />
        )}
      </div>
      <h3 title={displayName}>{displayName}</h3>
      <p>{formatMarketplaceCardPrice(product.price)}</p>
    </button>
  );
}
