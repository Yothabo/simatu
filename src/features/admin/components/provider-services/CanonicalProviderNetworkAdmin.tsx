import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';

type Provider = {
  provider_id: string; provider_type: string; display_name: string;
  provider_status: string; profile_status: string | null; services_total: number;
  services_pending_review: number; service_categories: Array<{ slug: string; name: string; participation_status: string }>;
};
type CategoryApplication = {
  provider_id: string; provider_name: string; category_slug: string;
  category_name: string; participation_status: string;
};
type ProfileApplication = {
  provider_id: string; provider_name: string; provider_status: string;
  display_name: string; short_description: string | null; description: string | null;
  profile_status: string;
};
type ServiceApplication = {
  id: string; provider_id: string; provider_name: string; name: string;
  category_name: string; subcategory_name: string | null; delivery_mode: string;
  price_type: string | null; amount_minor: number | null; currency_code: string | null;
};
type RequestPolicy = { is_active: boolean; request_expiry_minutes: number; guest_retention_days: number | null; max_offer_rounds: number; updated_at: string };
type CommissionPolicy = { id: string; policy_name: string; commission_basis_points: number; effective_from: string; effective_until: string | null; is_active: boolean; is_approved: boolean };
type Props = { accessToken: string };
const panel: CSSProperties = { border: '1px solid var(--admin-border-subtle)', borderRadius: 14, padding: 14, background: 'var(--admin-surface)' };
const field: CSSProperties = { width: '100%', minHeight: 38, border: '1px solid var(--admin-border-subtle)', borderRadius: 8, padding: '7px 9px', background: 'var(--admin-surface)', color: 'var(--admin-text-primary)', fontSize: 12 };
const button: CSSProperties = { minHeight: 34, border: '1px solid var(--admin-border-subtle)', borderRadius: 8, padding: '6px 10px', background: 'var(--admin-surface-muted)', color: 'var(--admin-text-primary)', fontSize: 11, fontWeight: 700, cursor: 'pointer' };
const money = (minor: number | null, currency: string | null) => minor == null ? 'Quote required' : new Intl.NumberFormat('en-ZA', { style: 'currency', currency: currency || 'ZAR' }).format(minor / 100);

export default function CanonicalProviderNetworkAdmin({ accessToken }: Props) {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [categories, setCategories] = useState<CategoryApplication[]>([]);
  const [profiles, setProfiles] = useState<ProfileApplication[]>([]);
  const [services, setServices] = useState<ServiceApplication[]>([]);
  const [requestPolicy, setRequestPolicy] = useState<RequestPolicy | null>(null);
  const [commissionPolicies, setCommissionPolicies] = useState<CommissionPolicy[]>([]);
  const [expiryMinutes, setExpiryMinutes] = useState('');
  const [retentionDays, setRetentionDays] = useState('');
  const [maxOfferRounds, setMaxOfferRounds] = useState('');
  const [requestPolicyActive, setRequestPolicyActive] = useState(false);
  const [commissionName, setCommissionName] = useState('');
  const [commissionBps, setCommissionBps] = useState('');
  const [commissionFrom, setCommissionFrom] = useState('');
  const [commissionUntil, setCommissionUntil] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const headers = {
    Authorization: 'Bearer ' + accessToken,
    'Content-Type': 'application/json',
  };

  const load = useCallback(async () => {
    setError('');
    try {
      const [networkResponse, categoryResponse, profileResponse, serviceResponse] = await Promise.all([
        fetch('/api/admin-provider-network', { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/admin-provider-category-reviews', { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/admin-provider-profile-reviews', { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/admin-provider-service-reviews', { headers: { Authorization: 'Bearer ' + accessToken } }),
      ]);
      const [network, categoryData, profileData, serviceData] = await Promise.all([
        networkResponse.json(), categoryResponse.json(), profileResponse.json(), serviceResponse.json(),
      ]);
      for (const [response, data] of [
        [networkResponse, network], [categoryResponse, categoryData],
        [profileResponse, profileData], [serviceResponse, serviceData],
      ] as const) {
        if (!response.ok) throw new Error(data.error || 'Unable to load provider review queues.');
      }
      setProviders(network.canonicalProviders || []);
      setCategories(categoryData.canonicalRequests || []);
      setProfiles(profileData.canonicalProfiles || []);
      setServices(serviceData.canonicalServices || []);
      setRequestPolicy(network.serviceRequestPolicy || null);
      setCommissionPolicies(network.commissionPolicies || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Canonical provider network is unavailable.');
    }
  }, [accessToken]);

  useEffect(() => { void load(); }, [load]);

  async function patch(url: string, body: Record<string, unknown>) {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(body) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Provider governance update failed.');
      setNotice('Provider governance update saved.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Provider governance update failed.');
    } finally { setBusy(false); }
  }

  async function saveRequestPolicy(event: FormEvent) {
    event.preventDefault();
    await patch('/api/admin-provider-network', {
      action: 'configure_request_policy',
      requestExpiryMinutes: Number(expiryMinutes),
      guestRetentionDays: retentionDays === '' ? null : Number(retentionDays),
      maxOfferRounds: Number(maxOfferRounds),
      isActive: requestPolicyActive,
    });
  }

  async function saveCommissionPolicy(event: FormEvent) {
    event.preventDefault();
    await patch('/api/admin-provider-network', {
      action: 'set_commission_policy',
      policyName: commissionName,
      commissionBasisPoints: Number(commissionBps),
      effectiveFrom: new Date(commissionFrom).toISOString(),
      effectiveUntil: commissionUntil ? new Date(commissionUntil).toISOString() : null,
      isActive: false,
    });
    setCommissionName(''); setCommissionBps(''); setCommissionFrom(''); setCommissionUntil('');
  }

  async function approveCommissionPolicy(policyId: string) {
    await patch('/api/admin-provider-network', {
      action: 'approve_commission_policy',
      policyId,
      approvalNote: 'Independently reviewed commission policy approval.',
    });
  }

  return (
    <section style={{ display: 'grid', gap: 14, marginBottom: 18 }}>
      <header>
        <h2 style={{ margin: 0, fontSize: 17, color: 'var(--admin-text-primary)' }}>Canonical provider network</h2>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--admin-text-secondary)' }}>Review individual and business providers, category participation, service listings and the policies that gate service requests.</p>
      </header>
      {error && <p role="alert" style={{ margin: 0, color: '#c65b42', fontSize: 12 }}>{error}</p>}
      {notice && <p role="status" style={{ margin: 0, color: 'var(--admin-text-secondary)', fontSize: 12 }}>{notice}</p>}

      <div style={panel}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Provider identities</h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {providers.map((provider) => (
            <div key={provider.provider_id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: 10, borderRadius: 9, background: 'var(--admin-surface-muted)' }}>
              <div>
                <strong style={{ fontSize: 12 }}>{provider.display_name}</strong>
                <p style={{ margin: '3px 0 0', fontSize: 11, color: 'var(--admin-text-secondary)' }}>
                  {provider.provider_type} · {provider.provider_status} · profile {provider.profile_status || 'missing'} · {provider.services_total} service(s)
                </p>
              </div>
              {provider.profile_status === 'pending_review' && (
                <div style={{ display: 'flex', gap: 5 }}>
                  <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-network', { action: 'review_provider', providerId: provider.provider_id, decision: 'approve' })}>Approve</button>
                  <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-network', { action: 'review_provider', providerId: provider.provider_id, decision: 'reject' })}>Return</button>
                  <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-network', { action: 'review_provider', providerId: provider.provider_id, decision: 'suspend' })}>Suspend</button>
                </div>
              )}
            </div>
          ))}
          {!providers.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>No canonical provider identities found.</p>}
        </div>
      </div>

      <div style={panel}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Category participation applications</h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {categories.map((item) => (
            <div key={item.provider_id + ':' + item.category_slug} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: 10, borderRadius: 9, background: 'var(--admin-surface-muted)' }}>
              <span style={{ fontSize: 12 }}>{item.provider_name} · {item.category_name}</span>
              <div style={{ display: 'flex', gap: 5 }}>
                <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-category-reviews', { providerId: item.provider_id, categorySlug: item.category_slug, decision: 'approved' })}>Approve</button>
                <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-category-reviews', { providerId: item.provider_id, categorySlug: item.category_slug, decision: 'rejected' })}>Reject</button>
              </div>
            </div>
          ))}
          {!categories.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>No pending category applications.</p>}
        </div>
      </div>

      <div style={panel}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Provider profile submissions</h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {profiles.map((item) => (
            <div key={item.provider_id} style={{ padding: 10, borderRadius: 9, background: 'var(--admin-surface-muted)' }}>
              <strong style={{ fontSize: 12 }}>{item.provider_name} · {item.display_name}</strong>
              <p style={{ margin: '4px 0', fontSize: 11, color: 'var(--admin-text-secondary)' }}>{item.short_description || item.description || 'No description provided.'}</p>
              <div style={{ display: 'flex', gap: 5 }}>
                <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-profile-reviews', { providerId: item.provider_id, decision: 'published' })}>Approve profile</button>
                <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-profile-reviews', { providerId: item.provider_id, decision: 'draft', reviewNote: 'Please update the submitted profile.' })}>Return</button>
              </div>
            </div>
          ))}
          {!profiles.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>No pending provider profiles.</p>}
        </div>
      </div>

      <div style={panel}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Service submissions</h3>
        <div style={{ display: 'grid', gap: 8 }}>
          {services.map((item) => (
            <div key={item.id} style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: 10, borderRadius: 9, background: 'var(--admin-surface-muted)' }}>
              <div>
                <strong style={{ fontSize: 12 }}>{item.name}</strong>
                <p style={{ margin: '3px 0 0', fontSize: 11, color: 'var(--admin-text-secondary)' }}>
                  {item.provider_name} · {item.category_name}{item.subcategory_name ? ' / ' + item.subcategory_name : ''} · {item.delivery_mode} · {money(item.amount_minor, item.currency_code)}
                </p>
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-service-reviews', { serviceId: item.id, decision: 'published' })}>Publish</button>
                <button style={button} disabled={busy} onClick={() => void patch('/api/admin-provider-service-reviews', { serviceId: item.id, decision: 'draft' })}>Return</button>
              </div>
            </div>
          ))}
          {!services.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>No pending service submissions.</p>}
        </div>
      </div>

      <div style={panel}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Service request policy</h3>
        <p style={{ margin: '0 0 10px', fontSize: 11, color: 'var(--admin-text-secondary)' }}>
          Current: {requestPolicy ? (requestPolicy.is_active ? 'Active' : 'Inactive') + ' · ' + requestPolicy.request_expiry_minutes + ' minute expiry · ' + requestPolicy.max_offer_rounds + ' offer rounds' : 'Not configured'}.
          Guest requests remain separately gated by SIM-053.
        </p>
        <form onSubmit={saveRequestPolicy} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <label style={{ fontSize: 11 }}>Expiry (minutes)<input style={field} type="number" min="5" max="10080" value={expiryMinutes} onChange={(event) => setExpiryMinutes(event.target.value)} required /></label>
          <label style={{ fontSize: 11 }}>Guest retention (days)<input style={field} type="number" min="1" max="3650" value={retentionDays} onChange={(event) => setRetentionDays(event.target.value)} /></label>
          <label style={{ fontSize: 11 }}>Maximum offer rounds<input style={field} type="number" min="1" max="10" value={maxOfferRounds} onChange={(event) => setMaxOfferRounds(event.target.value)} required /></label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}><input type="checkbox" checked={requestPolicyActive} onChange={(event) => setRequestPolicyActive(event.target.checked)} />Activate request policy</label>
          <button style={button} disabled={busy}>Save request policy</button>
        </form>
      </div>

      <div style={panel}>
        <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Provider-funded commission policy</h3>
        <p style={{ margin: '0 0 10px', fontSize: 11, color: 'var(--admin-text-secondary)' }}>
          No commission percentage is assumed. New policies remain inactive drafts until a different Super Admin independently approves them. Booking acceptance stays paused until an approved policy and provider balance are available.
        </p>
        <div style={{ display: 'grid', gap: 5, marginBottom: 10 }}>
          {commissionPolicies.map((item) => (
            <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <p style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>
                {item.policy_name} · {item.commission_basis_points / 100}% · {item.is_active ? 'Active' : 'Inactive'} · {item.is_approved ? 'Approved' : 'Draft'} · from {item.effective_from}
              </p>
              {!item.is_approved && !item.is_active && <button type="button" style={button} disabled={busy} onClick={() => void approveCommissionPolicy(item.id)}>Approve (second admin)</button>}
            </div>
          ))}
        </div>
        <form onSubmit={saveCommissionPolicy} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 8 }}>
          <label style={{ fontSize: 11 }}>Policy name<input style={field} value={commissionName} onChange={(event) => setCommissionName(event.target.value)} required maxLength={120} /></label>
          <label style={{ fontSize: 11 }}>Commission (basis points)<input style={field} type="number" min="0" max="10000" value={commissionBps} onChange={(event) => setCommissionBps(event.target.value)} required /></label>
          <label style={{ fontSize: 11 }}>Effective from<input style={field} type="datetime-local" value={commissionFrom} onChange={(event) => setCommissionFrom(event.target.value)} required /></label>
          <label style={{ fontSize: 11 }}>Effective until (optional)<input style={field} type="datetime-local" value={commissionUntil} onChange={(event) => setCommissionUntil(event.target.value)} /></label>
          <button style={button} disabled={busy}>Save commission policy</button>
        </form>
      </div>
    </section>
  );
}
