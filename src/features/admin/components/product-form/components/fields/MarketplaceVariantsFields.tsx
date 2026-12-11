import type { CSSProperties } from 'react';
import VerifiedAttributeControl from './VerifiedAttributeControl';
import type { AdminProduct, AdminProductAttribute, MarketplaceAttributeDefinition, MarketplaceProductVariant } from '../../types';

type Props = {
  form: AdminProduct;
  definitions: MarketplaceAttributeDefinition[];
  onChange: (field: keyof AdminProduct, value: unknown) => void;
};

const inputStyle: CSSProperties = {
  width: '100%', minHeight: 40, boxSizing: 'border-box',
  border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-md)',
  background: 'var(--admin-surface)', color: 'var(--admin-text-primary)',
  padding: '8px 10px', font: 'inherit',
};
const labelStyle: CSSProperties = { display: 'grid', gap: 5, color: 'var(--admin-text-primary)', fontSize: 'var(--admin-size-caption)' };
const gridStyle: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 'var(--admin-space-sm)' };

function validationFor(definition: MarketplaceAttributeDefinition) {
  return { ...(definition.validation || {}), ...(definition.validation_override || {}) };
}
function valuesFor(validation: Record<string, unknown>): string[] {
  const values = Array.isArray(validation.options) ? validation.options : validation.values;
  return Array.isArray(values) ? values.map((value) => typeof value === 'string' ? value : String((value as { value?: unknown })?.value ?? '')).filter(Boolean) : [];
}

export default function MarketplaceVariantsFields({ form, definitions, onChange }: Props) {
  const variants = form.variants || [];
  const variantDefinitions = definitions.filter((definition) => definition.is_variant_defining);
  const updateVariant = (index: number, patch: Partial<MarketplaceProductVariant>) => {
    onChange('variants', variants.map((variant, current) => current === index ? { ...variant, ...patch } : variant));
  };
  const updateAttribute = (index: number, definition: MarketplaceAttributeDefinition, value: unknown) => {
    const variant = variants[index];
    const current = variant.attributes || [];
    const next: AdminProductAttribute = {
      attribute_key: definition.attribute_key,
      label: definition.label,
      data_type: definition.data_type,
      unit: definition.unit,
      validation: validationFor(definition),
      is_required: definition.is_required,
      value,
    };
    updateVariant(index, {
      attributes: [...current.filter((attribute) => attribute.attribute_key !== definition.attribute_key), next],
    });
  };
  const addVariant = () => {
    const next: MarketplaceProductVariant = {
      sku: '',
      name: '',
      price: Number(form.price) || 0,
      supplier_cost: null,
      options: {},
      is_active: true,
      attributes: [],
    };
    onChange('variants', [...variants, next]);
  };

  return (
    <section style={{ display: 'grid', gap: 'var(--admin-space-md)', padding: 'var(--admin-space-md)', border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-lg)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h3 style={{ margin: 0, color: 'var(--admin-text-primary)' }}>Purchasable variants</h3>
          <p style={{ margin: '4px 0 0', color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>
            Keep one parent product and add each real purchasable option here. Use variants for differences customers choose—such as size, pack quantity, colour, capacity or configuration. Each option has its own SKU and price; stock is tracked against the variant. Enter only options that are actually supplied and available.
          </p>
        </div>
        <button type="button" onClick={addVariant} style={{ ...inputStyle, width: 'auto', whiteSpace: 'nowrap', cursor: 'pointer' }}>Add variant</button>
      </div>
      {variants.length === 0 && <p style={{ margin: 0, color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>No variants configured. Add each real size, pack, strength, colour or configuration customers can select. Do not create duplicate parent products for options of the same product.</p>}
      {variants.map((variant, index) => {
        const attributeMap = new Map((variant.attributes || []).map((attribute) => [attribute.attribute_key, attribute.value]));
        return (
          <article key={variant.id || 'new-' + index} style={{ display: 'grid', gap: 'var(--admin-space-sm)', padding: 'var(--admin-space-md)', border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-md)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <strong style={{ color: 'var(--admin-text-primary)' }}>Variant {index + 1}{variant.id ? ' · Existing' : ' · New'}</strong>
              <button type="button" onClick={() => onChange('variants', variants.filter((_, current) => current !== index))} style={{ ...inputStyle, width: 'auto', minHeight: 34, cursor: 'pointer' }}>Remove</button>
            </div>
            <div style={gridStyle}>
              <label style={labelStyle}>Variant SKU *
                <input style={inputStyle} value={variant.sku} maxLength={100} onChange={(event) => updateVariant(index, { sku: event.target.value.toUpperCase() })} placeholder="e.g. OXY-5-400ML" />
              </label>
              <label style={labelStyle}>Display name
                <input style={inputStyle} value={variant.name || ''} maxLength={120} onChange={(event) => updateVariant(index, { name: event.target.value })} placeholder="e.g. 400 ml" />
              </label>
              <label style={labelStyle}>Price (R) *
                <input style={inputStyle} type="number" min="0" step="0.01" value={variant.price ?? ''} onChange={(event) => updateVariant(index, { price: event.target.value === '' ? 0 : Number(event.target.value) })} />
              </label>
              <label style={labelStyle}>Supplier cost (R)
                <input style={inputStyle} type="number" min="0" step="0.01" value={variant.supplier_cost ?? ''} onChange={(event) => updateVariant(index, { supplier_cost: event.target.value === '' ? null : Number(event.target.value) })} />
              </label>
            </div>
            {variantDefinitions.length > 0 && (
              <div style={{ display: 'grid', gap: 8 }}>
                <strong style={{ color: 'var(--admin-text-primary)', fontSize: 'var(--admin-size-caption)' }}>Variant specifications</strong>
                <div style={gridStyle}>
                  {variantDefinitions.map((definition) => {
                    const value = attributeMap.get(definition.attribute_key);
                    const validation = validationFor(definition);
                    const options = valuesFor(validation);
                    return (
                      <label key={definition.id} style={labelStyle}>
                        {definition.label}{definition.is_required ? ' *' : ''}
                        {validation.verifiedOnly === true ? (
                          <VerifiedAttributeControl
                            productId={form.id}
                            variantId={variant.id}
                            variantOwned
                            attributeKey={definition.attribute_key}
                            dataType={definition.data_type}
                            options={options}
                            value={value}
                            onValueChange={(nextValue) => updateAttribute(index, definition, nextValue)}
                            decision={variant.attributes?.find((attribute) => attribute.attribute_key === definition.attribute_key)?.verification_decision}
                            verifierEmail={variant.attributes?.find((attribute) => attribute.attribute_key === definition.attribute_key)?.verifier_email}
                            verifiedAt={variant.attributes?.find((attribute) => attribute.attribute_key === definition.attribute_key)?.verification_created_at}
                            evidenceReference={variant.attributes?.find((attribute) => attribute.attribute_key === definition.attribute_key)?.evidence_reference}
                            notes={variant.attributes?.find((attribute) => attribute.attribute_key === definition.attribute_key)?.verification_notes}
                          />
                        ) : definition.data_type === 'boolean' ? (
                          <select style={inputStyle} value={typeof value === 'boolean' ? String(value) : ''} onChange={(event) => updateAttribute(index, definition, event.target.value === '' ? null : event.target.value === 'true')}>
                            <option value="">Not specified</option><option value="true">Yes</option><option value="false">No</option>
                          </select>
                        ) : definition.data_type === 'select' ? (
                          <select style={inputStyle} value={typeof value === 'string' ? value : ''} onChange={(event) => updateAttribute(index, definition, event.target.value)}>
                            <option value="">Select</option>{options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
                          </select>
                        ) : definition.data_type === 'multi_select' ? (
                          <select multiple style={{ ...inputStyle, minHeight: 80 }} value={Array.isArray(value) ? value as string[] : []} onChange={(event) => updateAttribute(index, definition, Array.from(event.target.selectedOptions, (option) => option.value))}>
                            {options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
                          </select>
                        ) : (
                          <input style={inputStyle} type={definition.data_type === 'number' ? 'number' : definition.data_type === 'date' ? 'date' : 'text'} value={value == null ? '' : String(value)} onChange={(event) => updateAttribute(index, definition, definition.data_type === 'number' ? (event.target.value === '' ? null : Number(event.target.value)) : event.target.value)} placeholder={definition.data_type === 'measurement' ? 'e.g. 400 ml' : ''} />
                        )}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
