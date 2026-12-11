import type { CSSProperties } from 'react';
import type { ProductFormFieldsProps } from './ProductFormFields.types';
import ProductDescriptionField from './fields/ProductDescriptionField';
import ProductIdentityFields from './fields/ProductIdentityFields';
import ProductImageField from './fields/ProductImageField';
import ProductPricingFields from './fields/ProductPricingFields';
import MarketplaceAttributesFields from './fields/MarketplaceAttributesFields';
import MarketplaceVariantsFields from './fields/MarketplaceVariantsFields';

const SELECT_STYLE: CSSProperties = { width: '100%', minHeight: 42, border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-md)', background: 'var(--admin-surface)', color: 'var(--admin-text-primary)', padding: '8px 12px', font: 'inherit' };
const SECTION_STYLE: CSSProperties = { display: 'grid', gap: 'var(--admin-space-sm)', padding: 'var(--admin-space-md)', border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-lg)' };

export default function ProductFormFields(props: ProductFormFieldsProps) {
  return (
    <>
      <ProductIdentityFields form={props.form} statusValue={props.statusValue} setStatusValue={props.setStatusValue} onChange={props.onChange} />
      <ProductPricingFields form={props.form} onChange={props.onChange} />
      <MarketplaceAttributesFields form={props.form} definitions={props.marketplaceAttributeDefinitions} loading={props.isLoadingMarketplaceAttributes} error={props.marketplaceAttributesError} onChange={props.onChange} />

      <section style={SECTION_STYLE}>
        <label style={{ display: 'grid', gap: 6, color: 'var(--admin-text-primary)', fontSize: 'var(--admin-size-body)' }}>Marketplace category
          <select value={props.form.marketplace_category_slug ?? ''} onChange={(e) => props.onChange('marketplace_category_slug', e.target.value || null)} disabled={props.isLoadingMarketplaceTaxonomy} style={SELECT_STYLE}><option value="" disabled>{props.isLoadingMarketplaceTaxonomy ? 'Loading assigned categories…' : props.marketplaceCategoryOptions.length ? 'Select marketplace category' : 'No published categories available'}</option>{props.marketplaceCategoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
        </label>
        <label style={{ display: 'grid', gap: 6, color: 'var(--admin-text-primary)', fontSize: 'var(--admin-size-body)' }}>Marketplace subcategory
          <select value={props.form.marketplace_subcategory_id ?? ''} onChange={(e) => props.onChange('marketplace_subcategory_id', e.target.value || null)} disabled={!props.form.marketplace_category_slug || props.isLoadingMarketplaceTaxonomy} style={SELECT_STYLE}><option value="" disabled>{!props.form.marketplace_category_slug ? 'Select category first' : props.marketplaceSubcategoryOptions.length ? 'Select marketplace subcategory' : 'No published subcategories available'}</option>{props.marketplaceSubcategoryOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
        </label>
        {props.marketplaceTaxonomyError && <span role="status" style={{ color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>{props.marketplaceTaxonomyError}</span>}
      </section>

      {props.form.marketplace_category_slug && props.form.marketplace_subcategory_id && (
        <MarketplaceVariantsFields form={props.form} definitions={props.marketplaceAttributeDefinitions} onChange={props.onChange} />
      )}

      <section style={{ display: 'grid', gap: 'var(--admin-space-md)' }}>
        <ProductDescriptionField form={props.form} onChange={props.onChange} />
        <ProductImageField form={props.form} isUploading={props.isUploading} onChange={props.onChange} onImageUpload={props.onImageUpload} />
      </section>
    </>
  );
}
