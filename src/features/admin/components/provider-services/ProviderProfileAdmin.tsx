import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';

type Profile = {
  display_name: string;
  short_description: string | null;
  description: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  website_url: string | null;
  public_contact_enabled: boolean;
  profile_status: string;
};

type Props = { accessToken: string };

const inputStyle: CSSProperties = {
  width: '100%',
  minHeight: 42,
  border: '1px solid var(--admin-border-subtle)',
  borderRadius: 10,
  padding: '8px 11px',
  background: 'var(--admin-surface)',
  color: 'var(--admin-text-primary)',
};
const labelStyle: React.CSSProperties = {
  display: 'grid',
  gap: 6,
  fontSize: 12,
  fontWeight: 650,
  color: 'var(--admin-text-secondary)',
};

export default function ProviderProfileAdmin({ accessToken }: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const headers = {
    Authorization: 'Bearer ' + accessToken,
    'Content-Type': 'application/json',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/provider-profile', {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load provider profile.');
      setProfile(data.profile);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Provider profile is unavailable.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { void load(); }, [load]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/provider-profile', {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          display_name: profile.display_name,
          short_description: profile.short_description,
          description: profile.description,
          contact_email: profile.contact_email,
          contact_phone: profile.contact_phone,
          website_url: profile.website_url,
          public_contact_enabled: profile.public_contact_enabled,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save provider profile.');
      setProfile(data.profile);
      setNotice('Provider profile saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save provider profile.');
    } finally {
      setSaving(false);
    }
  };

  const submit = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/provider-profile', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'submit' }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to submit provider profile.');
      setProfile(data.profile);
      setNotice('Provider profile submitted for platform review.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit provider profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p style={{ fontSize: 13, color: 'var(--admin-text-secondary)' }}>Loading provider profile…</p>;
  if (!profile) return <div role="alert" style={{ fontSize: 13, color: 'var(--admin-text-secondary)' }}>{error || 'Provider profile has not been initialized.'}</div>;

  const update = (field: keyof Profile, value: string | boolean) => {
    setProfile((current) => current ? { ...current, [field]: value } : current);
  };

  return (
    <section style={{ display: 'grid', gap: 12, padding: 15, border: '1px solid var(--admin-border-subtle)', borderRadius: 15, background: 'var(--admin-surface)' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--admin-text-primary)' }}>Provider profile</h2>
          <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--admin-text-secondary)' }}>Your public provider identity is reviewed separately from service listings.</p>
        </div>
        <span style={{ borderRadius: 99, padding: '5px 9px', background: 'var(--admin-surface-muted)', fontSize: 11, fontWeight: 700, color: 'var(--admin-text-secondary)' }}>{profile.profile_status.replace('_', ' ')}</span>
      </header>
      {error && <p role="alert" style={{ margin: 0, color: '#c65b42', fontSize: 12 }}>{error}</p>}
      {notice && <p role="status" style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>{notice}</p>}
      <form onSubmit={save} style={{ display: 'grid', gap: 11 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: 10 }}>
          <label style={labelStyle}>Provider display name
            <input required maxLength={120} style={inputStyle} value={profile.display_name || ''} onChange={(e) => update('display_name', e.target.value)} />
          </label>
          <label style={labelStyle}>Short description
            <input maxLength={240} style={inputStyle} value={profile.short_description || ''} onChange={(e) => update('short_description', e.target.value)} />
          </label>
          <label style={labelStyle}>Contact email
            <input type="email" maxLength={254} style={inputStyle} value={profile.contact_email || ''} onChange={(e) => update('contact_email', e.target.value)} />
          </label>
          <label style={labelStyle}>Contact phone
            <input maxLength={32} style={inputStyle} value={profile.contact_phone || ''} onChange={(e) => update('contact_phone', e.target.value)} />
          </label>
          <label style={labelStyle}>Website (HTTPS)
            <input type="url" maxLength={2048} style={inputStyle} value={profile.website_url || ''} onChange={(e) => update('website_url', e.target.value)} placeholder="https://" />
          </label>
        </div>
        <label style={labelStyle}>Provider description
          <textarea required maxLength={5000} rows={4} style={{ ...inputStyle, resize: 'vertical' }} value={profile.description || ''} onChange={(e) => update('description', e.target.value)} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12, color: 'var(--admin-text-secondary)' }}>
          <input type="checkbox" checked={profile.public_contact_enabled} onChange={(e) => update('public_contact_enabled', e.target.checked)} />
          Allow customers to see the contact details above on the public provider profile
        </label>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <button type="submit" disabled={saving} style={{ minHeight: 40, border: '1px solid var(--admin-border-subtle)', borderRadius: 9, padding: '8px 13px', fontSize: 12, fontWeight: 650 }}>{saving ? 'Saving…' : 'Save profile'}</button>
          {profile.profile_status === 'draft' && <button type="button" disabled={saving} onClick={() => void submit()} style={{ minHeight: 40, border: 0, borderRadius: 9, padding: '8px 13px', background: 'var(--admin-text-primary)', color: 'var(--admin-surface)', fontSize: 12, fontWeight: 650 }}>Submit for review</button>}
        </div>
      </form>
    </section>
  );
}
