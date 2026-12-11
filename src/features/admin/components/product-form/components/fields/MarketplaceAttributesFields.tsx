import type { CSSProperties } from 'react';
import VerifiedAttributeControl from './VerifiedAttributeControl';
import type {
  AdminProductAttribute,
  AdminProduct,
  MarketplaceAttributeDefinition,
} from '../../types';

type Props = {
  form: AdminProduct;
  definitions: MarketplaceAttributeDefinition[];
  loading: boolean;
  error: string | null;
  onChange: (field: keyof AdminProduct, value: unknown) => void;
};

const FIELD_STYLE: CSSProperties = {
  width: '100%',
  minHeight: 42,
  border: '1px solid var(--admin-border)',
  borderRadius: 'var(--ds-radius-md)',
  background: 'var(--admin-surface)',
  color: 'var(--admin-text-primary)',
  padding: '8px 12px',
  font: 'inherit',
};
const LABEL_STYLE: CSSProperties = {
  display: 'grid',
  gap: 6,
  color: 'var(--admin-text-primary)',
  fontSize: 'var(--admin-size-body)',
};
const GRID_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
  gap: 'var(--admin-space-md)',
};

function mergedValidation(definition: MarketplaceAttributeDefinition) {
  return { ...(definition.validation || {}), ...(definition.validation_override || {}) };
}

function optionValues(validation: Record<string, unknown>): string[] {
  const values = Array.isArray(validation.options) ? validation.options : validation.values;
  if (!Array.isArray(values)) return [];
  return values.map((option) => {
    if (typeof option === 'string') return option;
    if (option && typeof option === 'object' && 'value' in option) return String(option.value);
    return '';
  }).filter(Boolean);
}

export default function MarketplaceAttributesFields({
  form,
  definitions,
  loading,
  error,
  onChange,
}: Props) {
  const productDefinitions = definitions.filter((definition) => !definition.is_variant_defining);
  const publicDefinitions = productDefinitions.filter(
    (definition) => mergedValidation(definition).audience !== 'admin',
  );
  const adminDefinitions = productDefinitions.filter(
    (definition) => mergedValidation(definition).audience === 'admin',
  );
  const current = new Map((form.attributes || []).map((attribute) => [attribute.attribute_key, attribute]));

  const updateValue = (definition: MarketplaceAttributeDefinition, value: unknown) => {
    const existing = current.get(definition.attribute_key);
    const next: AdminProductAttribute = {
      attribute_key: definition.attribute_key,
      label: definition.label,
      data_type: definition.data_type,
      unit: definition.unit,
      validation: mergedValidation(definition),
      is_required: definition.is_required,
      value,
    };
    const attributes = (form.attributes || []).filter(
      (attribute) => attribute.attribute_key !== definition.attribute_key,
    );
    onChange('attributes', [...attributes, { ...existing, ...next }]);
  };

  const renderDefinition = (definition: MarketplaceAttributeDefinition) => {
    const value = current.get(definition.attribute_key)?.value;
    const validation = mergedValidation(definition);
    const verifiedOnly = validation.verifiedOnly === true;
    const options = optionValues(validation);
    const common = {
      id: 'marketplace-attribute-' + definition.attribute_key,
      disabled: verifiedOnly,
      style: FIELD_STYLE,
    };

    return (
      <label key={definition.id} style={LABEL_STYLE} htmlFor={common.id}>
        <span>{definition.label}{definition.is_required ? ' *' : ''}</span>
        {verifiedOnly ? (
          <VerifiedAttributeControl
            productId={form.id}
            attributeKey={definition.attribute_key}
            dataType={definition.data_type}
            options={options}
            value={value}
            onValueChange={(nextValue) => updateValue(definition, nextValue)}
            decision={current.get(definition.attribute_key)?.verification_decision}
            verifierEmail={current.get(definition.attribute_key)?.verifier_email}
            verifiedAt={current.get(definition.attribute_key)?.verification_created_at}
            evidenceReference={current.get(definition.attribute_key)?.evidence_reference}
            notes={current.get(definition.attribute_key)?.verification_notes}
          />
        ) : definition.data_type === 'boolean' ? (
          <select {...common} value={typeof value === 'boolean' ? String(value) : ''} onChange={(event) => updateValue(definition, event.target.value === 'true')}>
            <option value="">Not specified</option>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </select>
        ) : definition.data_type === 'select' ? (
          <select {...common} value={typeof value === 'string' ? value : ''} onChange={(event) => updateValue(definition, event.target.value)}>
            <option value="">Select an option</option>
            {options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
          </select>
        ) : definition.data_type === 'multi_select' ? (
          <select
            {...common}
            multiple
            value={Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []}
            onChange={(event) => updateValue(definition, Array.from(event.target.selectedOptions, (option) => option.value))}
            style={{ ...FIELD_STYLE, minHeight: 96 }}
          >
            {options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
          </select>
        ) : (
          <input
            {...common}
            type={definition.data_type === 'number' ? 'number' : definition.data_type === 'date' ? 'date' : 'text'}
            value={value == null ? '' : String(value)}
            onChange={(event) => updateValue(
              definition,
              definition.data_type === 'number'
                ? (event.target.value === '' ? null : Number(event.target.value))
                : event.target.value,
            )}
            maxLength={typeof validation.maxLength === 'number' ? validation.maxLength : undefined}
            placeholder={definition.data_type === 'measurement' ? 'e.g. 400 ml' : ''}
          />
        )}
        {verifiedOnly && (
          <small style={{ color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>
            This attribute is withheld from customers until independently verified.
          </small>
        )}
      </label>
    );
  };

  if (!form.marketplace_category_slug || !form.marketplace_subcategory_id) return null;

  return (
    <section style={{ display: 'grid', gap: 'var(--admin-space-md)', padding: 'var(--admin-space-md)', border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-lg)' }}>
      <div>
        <h3 style={{ margin: 0, color: 'var(--admin-text-primary)' }}>Product attributes</h3>
        <p style={{ margin: '4px 0 0', color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>
          Customer information is separated from internal procurement, verification and compliance records.
        </p>
      </div>
      {loading && <p role="status">Loading applicable attributes…</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !error && productDefinitions.length === 0 && (
        <p style={{ margin: 0, color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>
          No additional attributes are configured for this subcategory.
        </p>
      )}
      {!loading && !error && publicDefinitions.length > 0 && (
        <section aria-labelledby="public-marketplace-attributes">
          <h4 id="public-marketplace-attributes" style={{ margin: '0 0 8px', color: 'var(--admin-text-primary)' }}>Customer-facing information</h4>
          <div style={GRID_STYLE}>{publicDefinitions.map(renderDefinition)}</div>
        </section>
      )}
      {!loading && !error && adminDefinitions.length > 0 && (
        <section aria-labelledby="admin-marketplace-attributes">
          <h4 id="admin-marketplace-attributes" style={{ margin: '0 0 8px', color: 'var(--admin-text-primary)' }}>Internal administration &amp; compliance</h4>
          <p style={{ margin: '0 0 8px', color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>
            These values are restricted to authorised administrators and are never published to customers.
          </p>
          <div style={GRID_STYLE}>{adminDefinitions.map(renderDefinition)}</div>
        </section>
      )}
    </section>
  );
}
