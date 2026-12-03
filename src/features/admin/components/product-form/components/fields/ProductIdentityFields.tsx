import {
  AdminField,
  AdminInput,
} from '../../../../../../design-system/components';
import CustomDropdown from '../../../AdminDropdown';
import type { ProductFormFieldsProps } from '../ProductFormFields.types';

type Props = Pick<
  ProductFormFieldsProps,
  'form' | 'statusValue' | 'setStatusValue' | 'onChange'
>;

export default function ProductIdentityFields({
  form,
  statusValue,
  setStatusValue,
  onChange,
}: Props) {
  return (
    <>
      <AdminField label="Name" required>
        <AdminInput
          value={form.name}
          onChange={(e) => onChange('name', e.target.value)}
          placeholder="e.g. Noir Oud"
        />
      </AdminField>

      <div style={GRID_STYLE}>
        <AdminField label="Status" required>
          <CustomDropdown
            value={statusValue}
            onChange={(value) => {
              setStatusValue(value);
              onChange('is_active', value === 'active');
            }}
            options={[
              { value: 'active', label: 'Active' },
              { value: 'hidden', label: 'Hidden' },
            ]}
            placeholder="Select"
          />
        </AdminField>

        <AdminField label="SKU" required>
          <AdminInput
            value={form.sku ?? ''}
            onChange={(e) => onChange('sku', e.target.value.toUpperCase())}
            placeholder="e.g. SIM-001"
            maxLength={100}
          />
        </AdminField>
      </div>
    </>
  );
}

const GRID_STYLE = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr',
  gap: 'var(--admin-space-md)',
} as const;
