import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';

type CapabilityField =
  | 'discovery_visible'
  | 'provider_onboarding_enabled'
  | 'service_publishing_enabled'
  | 'booking_request_enabled'
  | 'waitlist_enabled'
  | 'negotiation_enabled';

type TaxonomyEntry = {
  slug: string;
  name: string;
  description?: string | null;
  category_slug?: string;
  sort_order: number;
} & Record<CapabilityField, boolean>;

type Props = { accessToken: string };

const fields: Array<{ key: CapabilityField; label: string }> = [
  { key: 'discovery_visible', label: 'Discovery visibility' },
  { key: 'provider_onboarding_enabled', label: 'Provider onboarding' },
  { key: 'service_publishing_enabled', label: 'Service publishing' },
  { key: 'booking_request_enabled', label: 'Booking requests' },
  { key: 'waitlist_enabled', label: 'Waitlist' },
  { key: 'negotiation_enabled', label: 'Negotiation' },
];

const panelStyle: CSSProperties = {
  display: 'grid',
  gap: 12,
  padding: 16,
  maxHeight: '42vh',
  overflowY: 'auto',
  border: '1px solid var(--admin-border-subtle)',
  borderRadius: 14,
  background: 'var(--admin-surface)',
  color: 'var(--admin-text-primary)',
};
const entryStyle: CSSProperties = {
  display: 'grid',
  gap: 10,
  padding: 12,
  border: '1px solid var(--admin-border-subtle)',
  borderRadius: 10,
  background: 'var(--admin-surface-muted)',
};
const switchGridStyle: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 155px), 1fr))',
  gap: 8,
};

export default function ServiceTaxonomyControls({ accessToken }: Props) {
  const [categories, setCategories] = useState<TaxonomyEntry[]>([]);
  const [subcategories, setSubcategories] = useState<TaxonomyEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    fetch('/api/admin-marketplace-taxonomy?serviceTaxonomy=1', {
      headers: { Accept: 'application/json', Authorization: 'Bearer ' + accessToken },
      cache: 'no-store',
      signal: controller.signal,
    }).then(async (response) => {
      const data = await response.json();
      if (!response.ok || !Array.isArray(data.categories) || !Array.isArray(data.subcategories)) {
        throw new Error(data.error || 'Service taxonomy controls are unavailable.');
      }
      if (!controller.signal.aborted) {
        setCategories(data.categories);
        setSubcategories(data.subcategories);
        setError('');
      }
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Service taxonomy controls are unavailable.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [accessToken]);

  const groupedSubcategories = useMemo(() => {
    const grouped = new Map<string, TaxonomyEntry[]>();
    for (const item of subcategories) {
      const list = grouped.get(item.category_slug || '') || [];
      list.push(item);
      grouped.set(item.category_slug || '', list);
    }
    return grouped;
  }, [subcategories]);

  const updateCapability = async (type: 'service_category' | 'service_subcategory', entry: TaxonomyEntry, field: CapabilityField, value: boolean) => {
    const key = type + ':' + entry.slug + ':' + field;
    setSavingKey(key);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/admin-marketplace-taxonomy?serviceTaxonomy=1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({ type, slug: entry.slug, [field]: value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to update service taxonomy capability.');
      const update = (current: TaxonomyEntry[]) => current.map((item) =>
        item.slug === entry.slug ? { ...item, [field]: value } : item
      );
      if (type === 'service_category') setCategories(update);
      else setSubcategories(update);
      setNotice('Service taxonomy capability saved.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update service taxonomy capability.');
    } finally {
      setSavingKey('');
    }
  };

  const renderSwitches = (type: 'service_category' | 'service_subcategory', entry: TaxonomyEntry) => (
    <div style={switchGridStyle}>
      {fields.map(({ key, label }) => {
        const busy = savingKey === type + ':' + entry.slug + ':' + key;
        return (
          <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 7, minHeight: 32, fontSize: 11, color: 'var(--admin-text-secondary)' }}>
            <input
              type="checkbox"
              checked={entry[key] === true}
              disabled={Boolean(savingKey)}
              onChange={(event) => void updateCapability(type, entry, key, event.target.checked)}
            />
            <span>{label}</span>
            {busy && <span aria-label="Saving">…</span>}
          </label>
        );
      })}
    </div>
  );

  return (
    <section style={panelStyle} aria-label="Service taxonomy capability controls">
      <header style={{ display: 'grid', gap: 4 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 750 }}>Service taxonomy controls</h2>
        <p style={{ margin: 0, maxWidth: 900, fontSize: 12, lineHeight: 1.5, color: 'var(--admin-text-secondary)' }}>
          Manage each category and subcategory independently. Discovery visibility controls public display. Provider onboarding gates new category assignments, service publishing gates new review/publication transitions, and booking requests independently controls whether customers may request a booking without hiding an otherwise discoverable service. Waitlist and negotiation are separate capabilities.
        </p>
      </header>
      {error && <p role="alert" style={{ margin: 0, color: '#c65b42', fontSize: 12 }}>{error}</p>}
      {notice && <p role="status" style={{ margin: 0, color: 'var(--admin-text-secondary)', fontSize: 12 }}>{notice}</p>}
      {loading ? <p role="status" style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>Loading service taxonomy…</p> : (
        <div style={{ display: 'grid', gap: 8 }}>
          {categories.map((category) => (
            <details key={category.slug} style={entryStyle}>
              <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>
                {category.name} <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--admin-text-secondary)' }}>· {(groupedSubcategories.get(category.slug) || []).length} subcategories</span>
              </summary>
              {category.description && <p style={{ margin: 0, fontSize: 11, lineHeight: 1.45, color: 'var(--admin-text-secondary)' }}>{category.description}</p>}
              {renderSwitches('service_category', category)}
              <div style={{ display: 'grid', gap: 7, paddingTop: 8, borderTop: '1px solid var(--admin-border-subtle)' }}>
                {(groupedSubcategories.get(category.slug) || []).map((subcategory) => (
                  <details key={subcategory.slug} style={{ display: 'grid', gap: 8, padding: 9, border: '1px solid var(--admin-border-subtle)', borderRadius: 8 }}>
                    <summary style={{ cursor: 'pointer', fontSize: 12, fontWeight: 600 }}>{subcategory.name}</summary>
                    {renderSwitches('service_subcategory', subcategory)}
                  </details>
                ))}
              </div>
            </details>
          ))}
          {!categories.length && !error && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>No service taxonomy entries are available yet.</p>}
        </div>
      )}
    </section>
  );
}
