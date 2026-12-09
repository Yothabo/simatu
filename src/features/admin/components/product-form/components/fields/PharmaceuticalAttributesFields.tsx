import type { CSSProperties } from 'react';
import type { ProductFormFieldsProps } from '../ProductFormFields.types';

type Props = Pick<ProductFormFieldsProps, 'form' | 'onChange'>;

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
const GRID_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
  gap: 'var(--admin-space-md)',
};
const LABEL_STYLE: CSSProperties = {
  display: 'grid',
  gap: 6,
  color: 'var(--admin-text-primary)',
  fontSize: 'var(--admin-size-body)',
};

export default function PharmaceuticalAttributesFields({ form, onChange }: Props) {
  if (form.marketplace_category_slug !== 'pharmaceuticals') return null;

  return (
    <section style={{ display: 'grid', gap: 'var(--admin-space-md)', padding: 'var(--admin-space-md)', border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-lg)' }}>
      <div>
        <h3 style={{ margin: 0, color: 'var(--admin-text-primary)' }}>Pharmaceutical classification</h3>
        <p style={{ margin: '4px 0 0', color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)' }}>
          Products remain unavailable for sale until the required facts and South African sale eligibility have been reviewed.
        </p>
      </div>
      <div style={GRID_STYLE}>
        <label style={LABEL_STYLE}>Brand *
          <input required maxLength={120} value={form.pharmaceutical_brand ?? ''} onChange={(e) => onChange('pharmaceutical_brand', e.target.value)} style={FIELD_STYLE} />
        </label>
        <label style={LABEL_STYLE}>Dosage form
          <select value={form.pharmaceutical_dosage_form ?? ''} onChange={(e) => onChange('pharmaceutical_dosage_form', e.target.value)} style={FIELD_STYLE}>
            <option value="">Not specified</option>
            {['tablet','capsule','cream','ointment','gel','lotion','serum','drops','spray','shampoo','suppository','gum','liquid','device','other'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <label style={LABEL_STYLE}>Regulatory classification *
          <select required value={form.pharmaceutical_regulatory_classification ?? 'not_assessed'} onChange={(e) => onChange('pharmaceutical_regulatory_classification', e.target.value)} style={FIELD_STYLE}>
            {['not_assessed','general_sale','complementary_medicine','scheduled_medicine','medical_device','cosmetic','other'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <label style={LABEL_STYLE}>Medicine schedule *
          <select required value={form.pharmaceutical_medicine_schedule ?? 'not_assessed'} onChange={(e) => onChange('pharmaceutical_medicine_schedule', e.target.value)} style={FIELD_STYLE}>
            {['not_assessed','unscheduled','schedule_0','schedule_1','schedule_2','schedule_3','schedule_4','schedule_5','schedule_6','schedule_7','schedule_8','not_applicable'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <label style={LABEL_STYLE}>Prescription required *
          <select required value={String(form.pharmaceutical_prescription_required ?? true)} onChange={(e) => onChange('pharmaceutical_prescription_required', e.target.value === 'true')} style={FIELD_STYLE}>
            <option value="true">Yes / not yet confirmed</option>
            <option value="false">No — verified</option>
          </select>
        </label>
        <label style={LABEL_STYLE}>Sale eligibility *
          <select required value={form.pharmaceutical_sale_eligibility ?? 'not_reviewed'} onChange={(e) => onChange('pharmaceutical_sale_eligibility', e.target.value)} style={FIELD_STYLE}>
            {['not_reviewed','eligible','restricted','prescription_only','not_for_sale'].map((value) => <option key={value} value={value}>{value.replaceAll('_', ' ')}</option>)}
          </select>
        </label>
        <label style={LABEL_STYLE}>Medical device classification
          <input maxLength={120} value={form.pharmaceutical_device_classification ?? ''} onChange={(e) => onChange('pharmaceutical_device_classification', e.target.value)} style={FIELD_STYLE} />
        </label>
      </div>
    </section>
  );
}
