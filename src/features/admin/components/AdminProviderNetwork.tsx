import { useEffect, useState } from 'react';

type ProviderCategory = {
  id: string;
  name: string;
  slug: string;
  is_primary: boolean;
  participation_status: 'requested' | 'approved' | 'rejected' | 'suspended';
};

type ProviderRecord = {
  store_id: string;
  store_name: string;
  store_slug: string;
  store_is_active: boolean;
  store_created_at: string;
  display_name: string | null;
  short_description: string | null;
  profile_status: 'draft' | 'pending_review' | 'published' | 'suspended' | 'retired' | null;
  profile_updated_at: string | null;
  categories: ProviderCategory[];
  services_total: number;
  services_draft: number;
  services_pending_review: number;
  services_published: number;
  services_suspended: number;
};

type Props = { accessToken: string };

const statusLabel = (status: string | null) => {
  if (!status) return 'Profile not initialized';
  return status.replaceAll('_', ' ');
};

const statusTone = (status: string | null) => {
  if (status === 'published' || status === 'approved') return '#16794b';
  if (status === 'pending_review' || status === 'requested') return '#9a6410';
  if (status === 'suspended' || status === 'rejected' || status === 'retired') return '#a33b36';
  return 'var(--admin-text-secondary)';
};

export default function AdminProviderNetwork({ accessToken }: Props) {
  const [providers, setProviders] = useState<ProviderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/admin-provider-network', {
          headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Unable to load providers.');
        if (!cancelled) setProviders(Array.isArray(data.providers) ? data.providers : []);
      } catch (cause) {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to load providers.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    if (accessToken) void load();
    return () => { cancelled = true; };
  }, [accessToken]);

  const activeProviders = providers.filter((provider) => provider.store_is_active).length;
  const awaitingReview = providers.filter((provider) =>
    provider.profile_status === 'pending_review' ||
    provider.categories.some((category) => category.participation_status === 'requested') ||
    provider.services_pending_review > 0
  ).length;
  const publishedServices = providers.reduce((total, provider) => total + provider.services_published, 0);

  return (
    <section className="flex w-full flex-col" style={{ gap: 'var(--admin-space-xl)' }}>
      <header>
        <p style={{ margin: 0, color: 'var(--admin-text-tertiary)', fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
          Platform workspace
        </p>
        <h1 style={{ margin: '5px 0', color: 'var(--admin-text-primary)', fontSize: 26, fontWeight: 750 }}>
          Service network
        </h1>
        <p style={{ margin: 0, maxWidth: 620, color: 'var(--admin-text-secondary)', fontSize: 13, lineHeight: 1.55 }}>
          Provider storefronts and service catalogues are managed independently from Simatu’s physical-product marketplace.
        </p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
        {[
          { label: 'Provider storefronts', value: providers.length },
          { label: 'Active storefronts', value: activeProviders },
          { label: 'Awaiting review', value: awaitingReview },
          { label: 'Published services', value: publishedServices },
        ].map((metric) => (
          <div key={metric.label} style={{ padding: 15, border: '1px solid var(--admin-border-subtle)', borderRadius: 13, background: 'var(--admin-surface)' }}>
            <p style={{ margin: 0, color: 'var(--admin-text-secondary)', fontSize: 11 }}>{metric.label}</p>
            <p style={{ margin: '7px 0 0', color: 'var(--admin-text-primary)', fontSize: 25, fontWeight: 750, fontVariantNumeric: 'tabular-nums' }}>{metric.value}</p>
          </div>
        ))}
      </div>

      {error && <div role="alert" style={{ padding: 13, border: '1px solid #c66b61', borderRadius: 10, color: 'var(--admin-text-primary)', fontSize: 13 }}>{error}</div>}

      {loading ? (
        <p style={{ padding: 24, textAlign: 'center', color: 'var(--admin-text-secondary)' }}>Loading provider network…</p>
      ) : providers.length === 0 ? (
        <div style={{ padding: 28, border: '1px dashed var(--admin-border-subtle)', borderRadius: 14, textAlign: 'center' }}>
          <h2 style={{ margin: 0, color: 'var(--admin-text-primary)', fontSize: 16 }}>No provider storefronts found</h2>
          <p style={{ margin: '7px 0 0', color: 'var(--admin-text-secondary)', fontSize: 13 }}>Provider records will appear here when they are provisioned through the provider onboarding workflow.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 10 }}>
          {providers.map((provider) => (
            <article key={provider.store_id} style={{ display: 'grid', gap: 12, padding: 15, border: '1px solid var(--admin-border-subtle)', borderRadius: 14, background: 'var(--admin-surface)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ margin: 0, color: 'var(--admin-text-primary)', fontSize: 16, fontWeight: 750 }}>{provider.display_name || provider.store_name}</h2>
                  <p style={{ margin: '3px 0 0', color: 'var(--admin-text-tertiary)', fontSize: 12 }}>{provider.store_name} · /{provider.store_slug}</p>
                  {provider.short_description && <p style={{ margin: '7px 0 0', color: 'var(--admin-text-secondary)', fontSize: 13 }}>{provider.short_description}</p>}
                </div>
                <span style={{ padding: '5px 9px', borderRadius: 99, background: 'var(--admin-surface-muted)', color: statusTone(provider.profile_status), fontSize: 11, fontWeight: 700, textTransform: 'capitalize' }}>
                  {statusLabel(provider.profile_status)}
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {provider.categories.length ? provider.categories.map((category) => (
                  <span key={category.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 8px', border: '1px solid var(--admin-border-subtle)', borderRadius: 99, color: 'var(--admin-text-secondary)', fontSize: 11, textTransform: 'capitalize' }}>
                    {category.is_primary ? 'Primary · ' : ''}{category.name}
                    <span style={{ color: statusTone(category.participation_status), fontWeight: 700 }}>· {category.participation_status}</span>
                  </span>
                )) : (
                  <span style={{ color: 'var(--admin-text-tertiary)', fontSize: 12 }}>No category participation recorded</span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 8 }}>
                {[
                  ['Services', provider.services_total],
                  ['Draft', provider.services_draft],
                  ['In review', provider.services_pending_review],
                  ['Published', provider.services_published],
                ].map(([label, value]) => (
                  <div key={label} style={{ padding: '9px 10px', borderRadius: 9, background: 'var(--admin-surface-muted)' }}>
                    <p style={{ margin: 0, color: 'var(--admin-text-tertiary)', fontSize: 10 }}>{label}</p>
                    <p style={{ margin: '3px 0 0', color: 'var(--admin-text-primary)', fontSize: 17, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{value}</p>
                  </div>
                ))}
              </div>
              {!provider.store_is_active && <p style={{ margin: 0, color: '#a33b36', fontSize: 12, fontWeight: 650 }}>Storefront is inactive</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
