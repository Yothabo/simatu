import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import ProviderProfileAdmin from './ProviderProfileAdmin';
import CanonicalProviderNetworkAdmin from './CanonicalProviderNetworkAdmin';
import ProviderServiceConfigurationPanel from './ProviderServiceConfigurationPanel';

type CategoryParticipation = {
  marketplace_category_id: string;
  name: string;
  participation_status: string;
};
type Subcategory = {
  id: string;
  category_id: string;
  name: string;
  category_name: string;
};
type ServiceTaxonomyCategory = {
  slug: string;
  name: string;
  description: string;
  sort_order: number;
  service_publishing_enabled: boolean;
};
type ServiceTaxonomySubcategory = {
  slug: string;
  category_slug: string;
  name: string;
  sort_order: number;
  service_publishing_enabled: boolean;
};
type ServicePrice = {
  price_type: string;
  amount_minor: number | null;
  currency_code: string;
  billing_unit: string | null;
};
type ProviderService = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: string;
  delivery_model: string;
  delivery_mode: string;
  duration_minutes: number | null;
  category_name: string | null;
  subcategory_name: string | null;
  service_category_slug: string | null;
  service_subcategory_slug: string | null;
  negotiation_enabled: boolean;
  provider_approval_category_name?: string;
  prices: ServicePrice[];
};

type Props = { accessToken: string };

const fieldStyle: CSSProperties = {
  width: '100%',
  minHeight: 44,
  border: '1px solid var(--admin-border-subtle)',
  borderRadius: 10,
  padding: '9px 12px',
  background: 'var(--admin-surface)',
  color: 'var(--admin-text-primary)',
};
const labelStyle: CSSProperties = {
  display: 'grid',
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
  color: 'var(--admin-text-secondary)',
};
const buttonStyle: CSSProperties = {
  minHeight: 42,
  borderRadius: 10,
  padding: '9px 14px',
  border: '1px solid var(--admin-border-subtle)',
  fontWeight: 600,
  fontSize: 13,
};

export default function ProviderServicesAdmin({ accessToken }: Props) {
  const [services, setServices] = useState<ProviderService[]>([]);
  const [categories, setCategories] = useState<CategoryParticipation[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [serviceCategories, setServiceCategories] = useState<ServiceTaxonomyCategory[]>([]);
  const [serviceSubcategories, setServiceSubcategories] = useState<ServiceTaxonomySubcategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [configuringServiceId, setConfiguringServiceId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [serviceCategorySlug, setServiceCategorySlug] = useState('');
  const [serviceSubcategorySlug, setServiceSubcategorySlug] = useState('');
  const [deliveryModel, setDeliveryModel] = useState('appointment');
  const [deliveryMode, setDeliveryMode] = useState('at_provider');
  const [negotiationEnabled, setNegotiationEnabled] = useState(false);
  const [duration, setDuration] = useState('60');
  const [priceType, setPriceType] = useState('fixed');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('ZAR');
  const [billingUnit, setBillingUnit] = useState('session');

  const headers = useMemo(() => ({
    Authorization: 'Bearer ' + accessToken,
    'Content-Type': 'application/json',
  }), [accessToken]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [serviceResponse, participationResponse, taxonomyResponse] = await Promise.all([
        fetch('/api/provider-services', { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/provider-category-participation', { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/marketplace-subcategories'),
      ]);
      const [serviceData, participationData, taxonomyData] = await Promise.all([
        serviceResponse.json(),
        participationResponse.json(),
        taxonomyResponse.json(),
      ]);
      if (!serviceResponse.ok) throw new Error(serviceData.error || 'Unable to load provider services.');
      if (!participationResponse.ok) throw new Error(participationData.error || 'Unable to load approved marketplace categories.');
      if (!taxonomyResponse.ok) throw new Error(taxonomyData.error || 'Unable to load marketplace taxonomy.');
      setServices(Array.isArray(serviceData.services) ? serviceData.services : []);
      setCategories(Array.isArray(participationData.participation) ? participationData.participation : []);
      setSubcategories(Array.isArray(taxonomyData.subcategories) ? taxonomyData.subcategories : []);
      setServiceCategories(Array.isArray(serviceData.serviceTaxonomy?.categories) ? serviceData.serviceTaxonomy.categories : []);
      setServiceSubcategories(Array.isArray(serviceData.serviceTaxonomy?.subcategories) ? serviceData.serviceTaxonomy.subcategories : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Provider services are unavailable.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { void load(); }, [load]);

  const approvedCategories = useMemo(
    () => categories.filter((item) => item.participation_status === 'approved'),
    [categories],
  );
  const categoryChoices = useMemo(() => {
    const unique = new Map<string, { id: string; name: string }>();
    subcategories.forEach((item) => unique.set(item.category_id, { id: item.category_id, name: item.category_name }));
    return Array.from(unique.values());
  }, [subcategories]);

  const availableServiceSubcategories = useMemo(
    () => serviceSubcategories.filter((item) => item.category_slug === serviceCategorySlug),
    [serviceSubcategories, serviceCategorySlug],
  );

  const resetForm = () => {
    setName('');
    setSlug('');
    setDescription('');
    setCategoryId('');
    setServiceCategorySlug('');
    setServiceSubcategorySlug('');
    setDeliveryModel('appointment');
    setDeliveryMode('at_provider');
    setNegotiationEnabled(false);
    setDuration('60');
    setPriceType('fixed');
    setAmount('');
    setBillingUnit('session');
  };

  const createService = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const price = {
        priceType,
        currencyCode: currency.trim().toUpperCase(),
        billingUnit: billingUnit || null,
        ...(priceType === 'quote_required' ? {} : { amountMinor: priceType === 'free' ? 0 : Math.round(Number(amount) * 100) }),
      };
      const response = await fetch('/api/provider-services', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          name: name.trim(),
          slug: slug.trim(),
          description: description.trim() || null,
          marketplaceCategoryId: categoryId,
          marketplaceSubcategoryId: null,
          serviceCategorySlug,
          serviceSubcategorySlug: serviceSubcategorySlug || null,
          deliveryModel,
          deliveryMode,
          negotiationEnabled,
          durationMinutes: duration === '' ? null : Number(duration),
          price,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to create service.');
      setNotice('Service saved as a draft. Add delivery details and submit it for review when ready.');
      setShowForm(false);
      resetForm();
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create service.');
    } finally {
      setSaving(false);
    }
  };

  const requestCategory = async (categoryId: string) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/provider-category-participation', {
        method: 'POST',
        headers,
        body: JSON.stringify({ categoryId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to request category participation.');
      setNotice('Category participation request submitted for platform review.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to request category participation.');
    } finally {
      setSaving(false);
    }
  };

  const submitForReview = async (serviceId: string) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/provider-services', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'submit', serviceId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to submit service for review.');
      setNotice('Service submitted for platform review.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to submit service.');
    } finally {
      setSaving(false);
    }
  };

  const money = (price: ServicePrice) => {
    if (price.price_type === 'quote_required') return 'Quote required';
    if (price.price_type === 'free') return 'Free';
    if (price.amount_minor == null) return 'Price on request';
    return new Intl.NumberFormat('en-ZA', {
      style: 'currency',
      currency: price.currency_code,
    }).format(Number(price.amount_minor) / 100);
  };

  return (
    <section style={{ display: 'grid', gap: 18, paddingBottom: 100 }}>
      <header style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--admin-text-tertiary)' }}>Provider catalogue</p>
          <h1 style={{ margin: '5px 0', fontSize: 25, fontWeight: 750, color: 'var(--admin-text-primary)' }}>Services</h1>
          <p style={{ margin: 0, maxWidth: 560, fontSize: 13, lineHeight: 1.5, color: 'var(--admin-text-secondary)' }}>Create and manage the services your team delivers. Simatu is focused on independent service providers; product selling is not part of this platform.</p>
        </div>
        <button type="button" style={{ ...buttonStyle, background: 'var(--admin-text-primary)', color: 'var(--admin-surface)' }} onClick={() => { setShowForm((value) => !value); setError(''); }}>
          {showForm ? 'Close form' : 'Add service'}
        </button>
      </header>

      <CanonicalProviderNetworkAdmin accessToken={accessToken} />

      <ProviderProfileAdmin accessToken={accessToken} />

      {categoryChoices.length > 0 && (
        <section style={{ display: 'grid', gap: 9, padding: 14, border: '1px solid var(--admin-border-subtle)', borderRadius: 14, background: 'var(--admin-surface)' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--admin-text-primary)' }}>Provider category approvals</h2>
            <p style={{ margin: '3px 0 0', fontSize: 12, color: 'var(--admin-text-secondary)' }}>Request provider participation approval. Your public service classification is selected separately when creating a service.</p>
          </div>
          <div style={{ display: 'grid', gap: 7 }}>
            {categoryChoices.map((item) => {
              const participation = categories.find((category) => category.marketplace_category_id === item.id);
              const approved = participation?.participation_status === 'approved';
              const requested = participation?.participation_status === 'requested';
              return (
                <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, fontSize: 13 }}>
                  <span style={{ color: 'var(--admin-text-primary)' }}>{item.name}</span>
                  {approved ? <span style={{ fontSize: 11, color: 'var(--admin-text-secondary)' }}>Approved</span> : requested ? <span style={{ fontSize: 11, color: 'var(--admin-text-secondary)' }}>Under review</span> : <button type="button" disabled={saving || participation?.participation_status === 'suspended'} style={{ ...buttonStyle, minHeight: 34, padding: '6px 10px' }} onClick={() => void requestCategory(item.id)}>Request access</button>}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {error && <div role="alert" style={{ border: '1px solid #d97757', borderRadius: 10, padding: 12, color: 'var(--admin-text-primary)', fontSize: 13 }}>{error}</div>}
      {notice && <div role="status" style={{ border: '1px solid var(--admin-border-subtle)', borderRadius: 10, padding: 12, color: 'var(--admin-text-primary)', fontSize: 13 }}>{notice}</div>}

      {showForm && (
        <form onSubmit={createService} style={{ display: 'grid', gap: 14, padding: 16, border: '1px solid var(--admin-border-subtle)', borderRadius: 16, background: 'var(--admin-surface)' }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 700, color: 'var(--admin-text-primary)' }}>New service</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 230px), 1fr))', gap: 12 }}>
            <label style={labelStyle}>Service name
              <input required minLength={2} maxLength={160} style={fieldStyle} value={name} onChange={(event) => { const value = event.target.value; setName(value); if (!slug || slug === name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) setSlug(value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')); }} placeholder="e.g. Hair styling" />
            </label>
            <label style={labelStyle}>URL slug
              <input required pattern="[a-z0-9]+(-[a-z0-9]+)*" style={fieldStyle} value={slug} onChange={(event) => setSlug(event.target.value)} placeholder="hair-styling" />
            </label>
            <label style={labelStyle}>Provider approval category
              <select required style={fieldStyle} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                <option value="">Select approved provider category</option>
                {approvedCategories.map((item) => <option key={item.marketplace_category_id} value={item.marketplace_category_id}>{item.name}</option>)}
              </select>
            </label>
            <label style={labelStyle}>Service category
              <select required style={fieldStyle} value={serviceCategorySlug} onChange={(event) => { setServiceCategorySlug(event.target.value); setServiceSubcategorySlug(''); }}>
                <option value="">Select canonical service category</option>
                {serviceCategories.map((item) => <option key={item.slug} value={item.slug}>{item.name}{item.service_publishing_enabled ? '' : ' · publishing paused'}</option>)}
              </select>
            </label>
            <label style={labelStyle}>Service subcategory
              <select style={fieldStyle} value={serviceSubcategorySlug} onChange={(event) => setServiceSubcategorySlug(event.target.value)} disabled={!serviceCategorySlug}>
                <option value="">No subcategory</option>
                {availableServiceSubcategories.map((item) => <option key={item.slug} value={item.slug}>{item.name}{item.service_publishing_enabled ? '' : ' · publishing paused'}</option>)}
              </select>
            </label>
            <label style={labelStyle}>Delivery model
              <select style={fieldStyle} value={deliveryModel} onChange={(event) => setDeliveryModel(event.target.value)}>
                <option value="appointment">Appointment</option><option value="on_demand">On demand</option><option value="consultation">Consultation</option><option value="project">Project</option><option value="recurring">Recurring</option><option value="experience">Experience</option>
              </select>
            </label>
            <label style={labelStyle}>Delivery mode
              <select style={fieldStyle} value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value)}>
                <option value="at_provider">At provider</option><option value="at_customer">At customer</option><option value="remote">Remote</option><option value="venue">At venue</option><option value="hybrid">Hybrid</option>
              </select>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12, color: 'var(--admin-text-secondary)' }}>
              <input type="checkbox" checked={negotiationEnabled} onChange={(event) => setNegotiationEnabled(event.target.checked)} />
              Allow price negotiation for this service
            </label>
            <p style={{ margin: '-3px 0 0', fontSize: 11, color: 'var(--admin-text-secondary)' }}>
              Negotiation is available only when the platform enables it for both the selected category and subcategory.
            </p>
            <label style={labelStyle}>Duration (minutes)
              <input type="number" min="1" max="10080" style={fieldStyle} value={duration} onChange={(event) => setDuration(event.target.value)} />
            </label>
            <label style={labelStyle}>Price type
              <select style={fieldStyle} value={priceType} onChange={(event) => setPriceType(event.target.value)}>
                <option value="fixed">Fixed</option><option value="starting_at">Starting at</option><option value="hourly">Hourly</option><option value="per_person">Per person</option><option value="package">Package</option><option value="recurring">Recurring</option><option value="quote_required">Quote required</option><option value="free">Free</option>
              </select>
            </label>
            {priceType !== 'quote_required' && priceType !== 'free' && (
              <label style={labelStyle}>Amount ({currency})
                <input type="number" required min="0" step="0.01" style={fieldStyle} value={amount} onChange={(event) => setAmount(event.target.value)} />
              </label>
            )}
            <label style={labelStyle}>Currency
              <input required minLength={3} maxLength={3} pattern="[A-Za-z]{3}" style={fieldStyle} value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} />
            </label>
            <label style={labelStyle}>Billing unit
              <select style={fieldStyle} value={billingUnit} onChange={(event) => setBillingUnit(event.target.value)}>
                <option value="session">Session</option><option value="hour">Hour</option><option value="person">Person</option><option value="visit">Visit</option><option value="project">Project</option><option value="month">Month</option><option value="package">Package</option>
              </select>
            </label>
          </div>
          <label style={labelStyle}>Description
            <textarea maxLength={10000} rows={4} style={{ ...fieldStyle, resize: 'vertical' }} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe what the service includes." />
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" style={buttonStyle} onClick={() => { setShowForm(false); resetForm(); }}>Cancel</button>
            <button type="submit" disabled={saving || !approvedCategories.length || !serviceCategories.length || !serviceCategorySlug} style={{ ...buttonStyle, background: 'var(--admin-text-primary)', color: 'var(--admin-surface)', opacity: saving || !approvedCategories.length || !serviceCategories.length || !serviceCategorySlug ? 0.5 : 1 }}>{saving ? 'Saving…' : 'Save draft service'}</button>
          </div>
          <p style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>The provider approval category preserves the existing approval record. The canonical service category and subcategory determine how customers find this service.</p>
          {!approvedCategories.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>Your provider account needs an approved provider category before services can be created.</p>}
          {!serviceCategories.length && <p style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>No service categories are currently open for provider onboarding.</p>}
        </form>
      )}

      {loading ? (
        <p style={{ padding: 24, textAlign: 'center', color: 'var(--admin-text-secondary)' }}>Loading services…</p>
      ) : services.length ? (
        <div style={{ display: 'grid', gap: 10 }}>
          {services.map((service) => (
            <article key={service.id} style={{ display: 'grid', gap: 10, padding: 15, border: '1px solid var(--admin-border-subtle)', borderRadius: 14, background: 'var(--admin-surface)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'flex-start' }}>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--admin-text-primary)' }}>{service.name}</h2>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--admin-text-secondary)' }}>{service.category_name || service.provider_approval_category_name || 'Unclassified service'}{service.subcategory_name ? ' · ' + service.subcategory_name : ''}</p>
                </div>
                <span style={{ flexShrink: 0, borderRadius: 99, padding: '4px 9px', background: 'var(--admin-surface-muted)', color: 'var(--admin-text-secondary)', fontSize: 11, fontWeight: 700 }}>{service.status.replace('_', ' ')}</span>
              </div>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: 'var(--admin-text-secondary)' }}>
                <span>{service.delivery_model.replace('_', ' ')}</span><span>{service.delivery_mode.replace('_', ' ')}</span>
                {service.duration_minutes ? <span>{service.duration_minutes} min</span> : null}
                {service.prices?.map((price, index) => <span key={index}>{money(price)}</span>)}
              </div>
              {service.description && <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--admin-text-secondary)' }}>{service.description}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" style={buttonStyle} onClick={() => setConfiguringServiceId((current) => current === service.id ? null : service.id)}>
                  {configuringServiceId === service.id ? 'Close delivery setup' : 'Configure delivery'}
                </button>
                {service.status === 'draft' && (
                  <button type="button" disabled={saving} style={buttonStyle} onClick={() => void submitForReview(service.id)}>Submit for review</button>
                )}
              </div>
              {configuringServiceId === service.id && (
                <ProviderServiceConfigurationPanel
                  service={service}
                  accessToken={accessToken}
                  onClose={() => setConfiguringServiceId(null)}
                />
              )}
            </article>
          ))}
        </div>
      ) : (
        <div style={{ padding: 28, textAlign: 'center', border: '1px dashed var(--admin-border-subtle)', borderRadius: 16 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--admin-text-primary)' }}>No services yet</h2>
          <p style={{ margin: '8px auto 14px', maxWidth: 360, fontSize: 13, color: 'var(--admin-text-secondary)' }}>Create your first service to start building your provider catalogue.</p>
          <button type="button" style={buttonStyle} onClick={() => setShowForm(true)}>Add your first service</button>
        </div>
      )}
    </section>
  );
}
