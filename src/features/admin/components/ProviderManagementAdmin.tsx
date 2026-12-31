import React, { useCallback, useEffect, useState } from 'react';

type ProviderService = {
  id: string;
  category_name: string;
  subcategory_name: string;
  title: string;
  description: string;
  service_mode: string;
  is_active: boolean;
  accepts_new_enquiries: boolean;
  booking_enabled: boolean;
  coverage: Array<{ id: string; area_label: string; city: string | null; province: string | null; radius_km: number; is_active: boolean }>;
};

type ProviderRecord = {
  id: string;
  email: string | null;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  verification_status: 'unverified' | 'pending' | 'verified' | 'rejected' | 'suspended';
  is_discoverable: boolean;
  accepts_new_enquiries: boolean;
  services: ProviderService[];
};

type Props = { accessToken: string };

const panelStyle: React.CSSProperties = {
  width: 'min(100%, 1180px)', height: '100%', margin: '0 auto', padding: '76px 20px 32px',
  overflowY: 'auto', boxSizing: 'border-box', color: '#f4f4f4',
};
const cardStyle: React.CSSProperties = {
  display: 'grid', gap: 14, padding: 20, border: '1px solid rgba(255,255,255,.14)',
  borderRadius: 12, background: '#191919',
};

export default function ProviderManagementAdmin({ accessToken }: Props) {
  const [providers, setProviders] = useState<ProviderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin-provider-management', {
        headers: { Accept: 'application/json', Authorization: `Bearer ${accessToken}` },
        cache: 'no-store',
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Provider records could not be loaded.');
      setProviders(Array.isArray(data.providers) ? data.providers : []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Provider records could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { void loadProviders(); }, [loadProviders]);

  const updateProvider = (providerId: string, update: Partial<ProviderRecord>) => {
    setProviders((current) => current.map((provider) => provider.id === providerId ? { ...provider, ...update } : provider));
  };

  const updateService = (providerId: string, serviceId: string, update: Partial<ProviderService>) => {
    setProviders((current) => current.map((provider) => provider.id !== providerId ? provider : {
      ...provider,
      services: provider.services.map((service) => service.id === serviceId ? { ...service, ...update } : service),
    }));
  };

  const saveProvider = async (provider: ProviderRecord) => {
    setSavingId(provider.id);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/admin-provider-management', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          provider_id: provider.id,
          verification_status: provider.verification_status,
          is_discoverable: provider.is_discoverable,
          accepts_new_enquiries: provider.accepts_new_enquiries,
          services: provider.services.map((service) => ({
            id: service.id,
            is_active: service.is_active,
            accepts_new_enquiries: service.accepts_new_enquiries,
            booking_enabled: service.booking_enabled,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Provider changes could not be saved.');
      setNotice(`Saved provider review for ${provider.display_name}.`);
      await loadProviders();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Provider changes could not be saved.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section style={panelStyle} aria-label="Provider management">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 22 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 650 }}>Service providers</h1>
          <p style={{ margin: '8px 0 0', color: '#aaa', fontSize: 13 }}>Review provider identity, service capabilities, coverage and publication eligibility.</p>
        </div>
        <button type="button" onClick={() => void loadProviders()} disabled={loading} style={{ padding: '10px 16px', border: '1px solid #555', borderRadius: 999, background: 'transparent', color: '#fff', cursor: 'pointer' }}>Refresh</button>
      </div>
      {error && <p role="alert" style={{ color: '#ff9b9b' }}>{error}</p>}
      {notice && <p role="status" style={{ color: '#b8e6c5' }}>{notice}</p>}
      {loading && <p style={{ color: '#aaa' }}>Loading provider records…</p>}
      {!loading && providers.length === 0 && <p style={{ color: '#aaa' }}>No provider profiles have been submitted.</p>}
      <div style={{ display: 'grid', gap: 14 }}>
        {providers.map((provider) => (
          <article key={provider.id} style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: 19 }}>{provider.display_name}</h2>
                <p style={{ margin: '5px 0', color: '#aaa', fontSize: 13 }}>{provider.email || 'No email available'}</p>
                <p style={{ margin: 0, color: '#888', fontSize: 11 }}>{provider.id}</p>
              </div>
              <span style={{ padding: '6px 10px', borderRadius: 999, background: '#292929', color: '#ddd', fontSize: 12 }}>{provider.verification_status}</span>
            </div>
            {provider.bio && <p style={{ margin: 0, color: '#ccc', lineHeight: 1.5 }}>{provider.bio}</p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
              <label style={{ display: 'grid', gap: 5, fontSize: 12, color: '#bbb' }}>
                Verification
                <select value={provider.verification_status} onChange={(event) => updateProvider(provider.id, {
                  verification_status: event.target.value as ProviderRecord['verification_status'],
                  is_discoverable: event.target.value === 'verified' ? provider.is_discoverable : false,
                })} style={{ minWidth: 160, padding: '9px 10px', borderRadius: 7, border: '1px solid #555', background: '#222', color: '#fff' }}>
                  <option value="unverified">Unverified</option>
                  <option value="pending">Pending review</option>
                  <option value="verified">Verified</option>
                  <option value="rejected">Rejected</option>
                  <option value="suspended">Suspended</option>
                </select>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ddd', fontSize: 13 }}>
                <input type="checkbox" checked={provider.is_discoverable} disabled={provider.verification_status !== 'verified'} onChange={(event) => updateProvider(provider.id, { is_discoverable: event.target.checked })} />
                Publicly discoverable
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#ddd', fontSize: 13 }}>
                <input type="checkbox" checked={provider.accepts_new_enquiries} onChange={(event) => updateProvider(provider.id, { accepts_new_enquiries: event.target.checked })} />
                Accepting enquiries
              </label>
            </div>
            <div style={{ display: 'grid', gap: 10 }}>
              <h3 style={{ margin: '8px 0 0', fontSize: 14 }}>Service capabilities ({provider.services.length})</h3>
              {provider.services.map((service) => (
                <div key={service.id} style={{ padding: 14, borderRadius: 8, background: '#111', border: '1px solid #303030' }}>
                  <div style={{ marginBottom: 8 }}>
                    <strong style={{ fontSize: 14 }}>{service.title}</strong>
                    <p style={{ margin: '4px 0', color: '#999', fontSize: 12 }}>{service.category_name} / {service.subcategory_name} · {service.service_mode.replace(/_/g, ' ')}</p>
                  </div>
                  {service.description && <p style={{ margin: '0 0 10px', color: '#bbb', fontSize: 13 }}>{service.description}</p>}
                  {service.coverage.length > 0 && <p style={{ margin: '0 0 10px', color: '#999', fontSize: 12 }}>Coverage: {service.coverage.map((area) => `${area.area_label}${area.is_active ? '' : ' (inactive)'}`).join(', ')}</p>}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#ddd', fontSize: 12 }}>
                      <input type="checkbox" checked={service.is_active} onChange={(event) => updateService(provider.id, service.id, { is_active: event.target.checked })} />
                      Service active
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#ddd', fontSize: 12 }}>
                      <input type="checkbox" checked={service.accepts_new_enquiries} disabled={!service.is_active} onChange={(event) => updateService(provider.id, service.id, { accepts_new_enquiries: event.target.checked })} />
                      Accept enquiries
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, color: '#ddd', fontSize: 12 }}>
                      <input type="checkbox" checked={service.booking_enabled} disabled={!service.is_active || provider.verification_status !== 'verified' || !provider.is_discoverable || !provider.accepts_new_enquiries} onChange={(event) => updateService(provider.id, service.id, { booking_enabled: event.target.checked })} />
                      Booking capability enabled
                    </label>
                  </div>
                </div>
              ))}
              {provider.services.length === 0 && <p style={{ margin: 0, color: '#999', fontSize: 13 }}>No service capabilities submitted yet.</p>}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" onClick={() => void saveProvider(provider)} disabled={savingId === provider.id} style={{ padding: '10px 18px', border: 0, borderRadius: 999, background: '#f0f0f0', color: '#111', fontWeight: 650, cursor: 'pointer' }}>
                {savingId === provider.id ? 'Saving…' : 'Save provider review'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
