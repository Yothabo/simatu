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
          placeholder="Write the customer-facing product description..."
          rows={3}
        />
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
