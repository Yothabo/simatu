import React from 'react';
import { FaTimes } from 'react-icons/fa';
import './DiscoveryCategoryPage.css';

type Category = { id: string; category: string; title: string; image: string; alt: string };

type DiscoveryCategoryPageProps = {
  categories: Category[];
  onClose: () => void;
  onSelect: (category: string) => void;
};

export default function DiscoveryCategoryPage({ categories, onClose, onSelect }: DiscoveryCategoryPageProps) {
  return (
    <div className="discovery-category-page" role="dialog" aria-modal="true" aria-label="Browse categories">
      <div className="discovery-category-page__glass">
        <header className="discovery-category-page__header">
          <div><span className="discovery-category-page__eyebrow">Discover</span><h1>Categories</h1></div>
          <button type="button" className="discovery-category-page__close" onClick={onClose} aria-label="Close categories"><FaTimes /></button>
        </header>
        <div className="discovery-category-page__grid">
          {categories.map((category) => (
            <button type="button" key={category.id} className="discovery-category-page__tile" onClick={() => onSelect(category.category)}>
              <img src={category.image} alt={category.alt} loading="lazy" />
              <span>{category.category}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
