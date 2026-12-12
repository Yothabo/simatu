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
  return (
    <button
      type="button"
      className={['kinetic-moodboard__product-card', className].filter(Boolean).join(' ')}
      onClick={onClick}
      aria-label={'View ' + product.name}
    >
      <div className="kinetic-moodboard__product-image">
        {product.image_url ? (
          <SharedImage src={product.image_url} alt={product.name} loading="lazy" decoding="async" />
        ) : (
          <div className="kinetic-moodboard__product-image-fallback" aria-hidden="true" />
        )}
      </div>
      <h3>{product.name}</h3>
      <p>{formatMarketplaceCardPrice(product.price)}</p>
    </button>
  );
}
