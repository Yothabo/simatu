import {
  AdminField,
  AdminTextarea,
} from '../../../../../../design-system/components';
import type { ProductFormFieldsProps } from '../ProductFormFields.types';

type Props = Pick<ProductFormFieldsProps, 'form' | 'onChange'>;

export default function ProductDescriptionField({ form, onChange }: Props) {
  return (
    <>
      <AdminField label="Public description">
        <AdminTextarea
          value={form.public_description ?? ''}
          onChange={(e) => onChange('public_description', e.target.value)}
          placeholder="Explain what the product is, what is included, who it is suitable for, and the practical details customers need before buying..."
          rows={5}
        />
        <p style={{ margin: '6px 0 0', color: 'var(--admin-text-secondary)', fontSize: 'var(--admin-size-caption)', lineHeight: 1.5 }}>
          Write for a customer making a purchase decision. Cover the product's purpose, key features, contents or ingredients where relevant, dimensions or capacity, compatibility or suitability, care or storage, and important limitations. Use only confirmed product facts; do not invent benefits, medical claims, certifications or specifications. Category attributes below provide structured details and should complement—not repeat—this description.
        </p>
      </AdminField>
      <AdminField label="Internal notes (admin only)">
        <AdminTextarea
          value={form.description ?? ''}
          onChange={(e) => onChange('description', e.target.value)}
          placeholder="Supplier references, procurement notes and internal review..."
          rows={3}
        />
      </AdminField>
    </>
  );
}
