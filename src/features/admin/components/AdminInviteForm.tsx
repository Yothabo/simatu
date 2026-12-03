import type { FormEvent } from 'react';
import {
  AdminButton,
  AdminField,
  AdminInput,
  AdminSectionHeader,
  AdminSelect,
} from '../../../design-system/components';

type AdminInviteFormProps = {
  email: string;
  setEmail: (value: string) => void;
  storeSlug: string;
  setStoreSlug: (value: string) => void;
  stores: Array<{ id: string; name: string; slug: string }>;
  isInviting: boolean;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
};

export default function AdminInviteForm({
  email,
  setEmail,
  storeSlug,
  setStoreSlug,
  stores,
  isInviting,
  onSubmit,
}: AdminInviteFormProps) {
  return (
    <section
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--admin-space-md)',
      }}
    >
      <AdminSectionHeader
        title="Invite Provider Administrator"
        as="h3"
        compact
      />

      <form
        onSubmit={onSubmit}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--admin-space-md)',
        }}
      >
        <AdminField label="Email address" htmlFor="new-admin-email" required>
          <AdminInput
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@example.com"
            autoComplete="email"
            required
            maxLength={254}
            disabled={isInviting || stores.length === 0}
            id="new-admin-email"
          />
        </AdminField>

        <AdminField label="Assign storefront" htmlFor="new-admin-store">
          <AdminSelect
            id="new-admin-store"
            value={storeSlug}
            onChange={(e) =>
              setStoreSlug(e.target.value as 'yotaabo' | 'poshies')
            }
            options={stores.map((store) => ({ value: store.slug, label: store.name }))}
            disabled={isInviting}
          />
        </AdminField>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <AdminButton
            variant="primary"
            shape="pill"
            type="submit"
            ariaLabel={isInviting ? 'Sending invitation' : 'Send invitation'}
            disabled={isInviting || !email.trim() || !storeSlug || stores.length === 0}
            loading={isInviting}
          >
            Send invitation
          </AdminButton>
        </div>
      </form>
    </section>
  );
}
