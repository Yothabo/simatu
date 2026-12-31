import React from 'react';
import type { ServiceDiscoverySuggestion } from '../../../domain/marketplace/service-discovery-search';
import './moodboard-search.css';

type Props = {
  query: string;
  suggestions?: ServiceDiscoverySuggestion[];
  categories?: string[];
  onSuggestionSelect?: (suggestion: ServiceDiscoverySuggestion) => void;
  onCategorySelect?: (category: string) => void;
  emptyMessage?: string;
  ariaLabel?: string;
  className?: string;
};

export default function MoodboardPredictiveSearch({
  query,
  suggestions = [],
  categories = [],
  onSuggestionSelect,
  onCategorySelect,
  emptyMessage = 'No matching services or categories.',
  ariaLabel = 'Service and category suggestions',
  className = '',
}: Props) {
  if (!query.trim()) return null;
  const categorySuggestions = suggestions.filter((suggestion) => suggestion.kind === 'category');
  const serviceSuggestions = suggestions.filter((suggestion) => suggestion.kind === 'subcategory');
  const hasResults = suggestions.length > 0 || categories.length > 0;

  return (
    <div className={`kinetic-moodboard__search-results ${className}`} role="listbox" aria-label={ariaLabel}>
      {!hasResults && <div className="kinetic-moodboard__search-status">{emptyMessage}</div>}
      {categorySuggestions.length > 0 && (
        <div className="kinetic-moodboard__suggestion-group">
          <div className="kinetic-moodboard__suggestion-heading">CATEGORIES</div>
          {categorySuggestions.map((suggestion) => (
            <button type="button" className="kinetic-moodboard__suggestion kinetic-moodboard__suggestion-button"
              key={`category:${suggestion.categoryId}`} onClick={() => onSuggestionSelect?.(suggestion)}>
              <span className="kinetic-moodboard__suggestion-icon" aria-hidden="true">⌕</span>
              <span className="kinetic-moodboard__suggestion-text">
                <span className="kinetic-moodboard__suggestion-name">{suggestion.label}</span>
                <span className="kinetic-moodboard__suggestion-detail">{suggestion.description}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {serviceSuggestions.length > 0 && (
        <div className="kinetic-moodboard__suggestion-group">
          <div className="kinetic-moodboard__suggestion-heading">SERVICES</div>
          {serviceSuggestions.map((suggestion) => (
            <button type="button" className="kinetic-moodboard__suggestion kinetic-moodboard__suggestion-button"
              key={`subcategory:${suggestion.categoryId}:${suggestion.subcategoryId}`}
              onClick={() => onSuggestionSelect?.(suggestion)}>
              <span className="kinetic-moodboard__suggestion-icon" aria-hidden="true">⌕</span>
              <span className="kinetic-moodboard__suggestion-text">
                <span className="kinetic-moodboard__suggestion-name">{suggestion.label}</span>
                <span className="kinetic-moodboard__suggestion-detail">{suggestion.categoryLabel}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {suggestions.length === 0 && categories.length > 0 && (
        <div className="kinetic-moodboard__suggestion-group">
          <div className="kinetic-moodboard__suggestion-heading">SUBCATEGORIES</div>
          {categories.map((category) => (
            <button type="button" className="kinetic-moodboard__suggestion kinetic-moodboard__suggestion-button"
              key={category} onClick={() => onCategorySelect?.(category)}>
              <span className="kinetic-moodboard__suggestion-icon" aria-hidden="true">⌕</span>
              <span className="kinetic-moodboard__suggestion-text">
                <span className="kinetic-moodboard__suggestion-name">{category}</span>
                <span className="kinetic-moodboard__suggestion-detail">Open category context</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
