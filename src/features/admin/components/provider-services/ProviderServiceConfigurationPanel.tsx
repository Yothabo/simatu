import { useCallback, useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';

type Service = { id: string; name: string };
type Location = { id: string; name: string; locality: string; country_code: string; is_active: boolean };
type Person = { id: string; display_name: string; is_active: boolean };
type Resource = { id: string; name: string; resource_type: string; capacity: number; is_active: boolean };
type Assignment = { id: string; person_id: string | null; resource_id: string | null; is_active: boolean };
type Coverage = { id: string; coverage_type: string; locality: string | null; is_active: boolean };
type Rule = { id: string; weekday: number; start_local_time: string; end_local_time: string; timezone: string; is_active: boolean };
type Media = { id: string; media_url: string; alt_text: string; caption: string | null; sort_order: number };

type Props = { service: Service; accessToken: string; onClose: () => void };
const control: CSSProperties = { width: '100%', minHeight: 38, border: '1px solid var(--admin-border-subtle)', borderRadius: 8, padding: '7px 9px', background: 'var(--admin-surface)', color: 'var(--admin-text-primary)', fontSize: 12 };
const label: CSSProperties = { display: 'grid', gap: 5, fontSize: 11, fontWeight: 650, color: 'var(--admin-text-secondary)' };
const action: CSSProperties = { minHeight: 36, border: '1px solid var(--admin-border-subtle)', borderRadius: 8, padding: '6px 10px', fontSize: 11, fontWeight: 700 };

export default function ProviderServiceConfigurationPanel({ service, accessToken, onClose }: Props) {
  const [locations, setLocations] = useState<Location[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [coverage, setCoverage] = useState<Coverage[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [rules, setRules] = useState<Rule[]>([]);
  const [media, setMedia] = useState<Media[]>([]);
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaAlt, setMediaAlt] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locality, setLocality] = useState('');
  const [personName, setPersonName] = useState('');
  const [resourceName, setResourceName] = useState('');
  const [resourceType, setResourceType] = useState('room');
  const [coverageType, setCoverageType] = useState('locality');
  const [coverageValue, setCoverageValue] = useState('');
  const [personId, setPersonId] = useState('');
  const [resourceId, setResourceId] = useState('');
  const [weekday, setWeekday] = useState('1');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('17:00');
  const [timezone, setTimezone] = useState('UTC');

  const headers = {
    Authorization: 'Bearer ' + accessToken,
    'Content-Type': 'application/json',
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [deliveryResponse, availabilityResponse, mediaResponse] = await Promise.all([
        fetch('/api/provider-delivery-config?serviceId=' + encodeURIComponent(service.id), { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/provider-service-availability?serviceId=' + encodeURIComponent(service.id), { headers: { Authorization: 'Bearer ' + accessToken } }),
        fetch('/api/provider-service-media?serviceId=' + encodeURIComponent(service.id), { headers: { Authorization: 'Bearer ' + accessToken } }),
      ]);
      const [deliveryData, availabilityData, mediaData] = await Promise.all([deliveryResponse.json(), availabilityResponse.json(), mediaResponse.json()]);
      if (!deliveryResponse.ok) throw new Error(deliveryData.error || 'Unable to load delivery configuration.');
      if (!availabilityResponse.ok) throw new Error(availabilityData.error || 'Unable to load service availability.');
      if (!mediaResponse.ok) throw new Error(mediaData.error || 'Unable to load service media.');
      setLocations(deliveryData.locations || []);
      setPeople(deliveryData.people || []);
      setResources(deliveryData.resources || []);
      setCoverage(deliveryData.coverage || []);
      setAssignments(deliveryData.assignments || []);
      setRules(availabilityData.rules || []);
      setMedia(mediaData.media || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load service configuration.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, service.id]);

  useEffect(() => { void load(); }, [load]);

  const post = async (url: string, body: Record<string, unknown>) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to save configuration.');
      setNotice('Configuration saved.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to save configuration.');
    } finally {
      setBusy(false);
    }
  };

  const createLocation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-delivery-config', {
      action: 'create_location', name: locationName, locality, countryCode: 'ZA',
      locationType: 'business', publicAddress: false,
    }).then(() => { setLocationName(''); });
  };
  const createPerson = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-delivery-config', { action: 'create_person', displayName: personName })
      .then(() => setPersonName(''));
  };
  const createResource = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-delivery-config', { action: 'create_resource', name: resourceName, resourceType, capacity: 1 })
      .then(() => setResourceName(''));
  };
  const addCoverage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-delivery-config', {
      action: 'add_coverage', serviceId: service.id, coverageType,
      ...(coverageType === 'location' ? { locationId: coverageValue } : { countryCode: 'ZA', [coverageType === 'locality' ? 'locality' : 'postalCode']: coverageValue }),
    });
  };
  const assign = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-delivery-config', {
      action: 'assign_delivery', serviceId: service.id,
      ...(personId ? { personId } : {}),
      ...(resourceId ? { resourceId } : {}),
      assignmentRole: 'delivery',
    }).then(() => { setPersonId(''); setResourceId(''); });
  };
  const addMedia = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-service-media', {
      serviceId: service.id, mediaUrl, altText: mediaAlt, caption: mediaCaption || null,
      sortOrder: media.length,
    }).then(() => { setMediaUrl(''); setMediaAlt(''); setMediaCaption(''); });
  };
  const removeMedia = async (mediaId: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch('/api/provider-service-media', {
        method: 'DELETE', headers,
        body: JSON.stringify({ serviceId: service.id, mediaId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to remove service media.');
      setNotice('Media reference removed.');
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to remove service media.');
    } finally {
      setBusy(false);
    }
  };
  const addRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void post('/api/provider-service-availability?serviceId=' + encodeURIComponent(service.id), {
      action: 'create_rule', weekday: Number(weekday), startLocalTime: startTime,
      endLocalTime: endTime, timezone,
    });
  };

  const sectionStyle: CSSProperties = { display: 'grid', gap: 8, padding: 11, border: '1px solid var(--admin-border-subtle)', borderRadius: 11 };
  const titleStyle: CSSProperties = { margin: 0, fontSize: 12, fontWeight: 750, color: 'var(--admin-text-primary)' };

  return (
    <section style={{ display: 'grid', gap: 12, padding: 13, border: '1px solid var(--admin-border-subtle)', borderRadius: 14, background: 'var(--admin-surface-muted)' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
        <div><h3 style={{ ...titleStyle, fontSize: 14 }}>Delivery setup · {service.name}</h3><p style={{ margin: '3px 0 0', fontSize: 11, color: 'var(--admin-text-secondary)' }}>Locations, coverage, delivery people, resources and weekly availability.</p></div>
        <button type="button" style={action} onClick={onClose}>Close</button>
      </header>
      {error && <p role="alert" style={{ margin: 0, color: '#c65b42', fontSize: 12 }}>{error}</p>}
      {notice && <p role="status" style={{ margin: 0, fontSize: 12, color: 'var(--admin-text-secondary)' }}>{notice}</p>}
      {loading ? <p style={{ fontSize: 12, color: 'var(--admin-text-secondary)' }}>Loading configuration…</p> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))', gap: 10 }}>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Provider locations</h4>
            {locations.map((item) => <p key={item.id} style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>{item.name} · {item.locality} {item.is_active ? '' : '(inactive)'}</p>)}
            <form onSubmit={createLocation} style={{ display: 'grid', gap: 7 }}>
              <input required maxLength={120} style={control} value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="Location name" />
              <input required maxLength={120} style={control} value={locality} onChange={(e) => setLocality(e.target.value)} placeholder="Town / city" />
              <button disabled={busy} style={action}>Add private location</button>
            </form>
          </div>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Service coverage</h4>
            {coverage.map((item) => <p key={item.id} style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>{item.coverage_type}{item.locality ? ' · ' + item.locality : ''} {item.is_active ? '' : '(inactive)'}</p>)}
            <form onSubmit={addCoverage} style={{ display: 'grid', gap: 7 }}>
              <select style={control} value={coverageType} onChange={(e) => { setCoverageType(e.target.value); setCoverageValue(''); }}>
                <option value="locality">Locality</option><option value="postal_code">Postal code</option><option value="location">Provider location</option>
              </select>
              {coverageType === 'location' ? (
                <select required style={control} value={coverageValue} onChange={(e) => setCoverageValue(e.target.value)}>
                  <option value="">Select location</option>{locations.filter((item) => item.is_active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              ) : <input required style={control} value={coverageValue} onChange={(e) => setCoverageValue(e.target.value)} placeholder={coverageType === 'locality' ? 'Town / city' : 'Postal code'} />}
              <button disabled={busy || !coverageValue} style={action}>Add coverage</button>
            </form>
          </div>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Delivery people</h4>
            {people.map((item) => <p key={item.id} style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>{item.display_name} {item.is_active ? '' : '(inactive)'}</p>)}
            <form onSubmit={createPerson} style={{ display: 'grid', gap: 7 }}>
              <input required maxLength={120} style={control} value={personName} onChange={(e) => setPersonName(e.target.value)} placeholder="Person / professional name" />
              <button disabled={busy}>Add person</button>
            </form>
          </div>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Capacity resources</h4>
            {resources.map((item) => <p key={item.id} style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>{item.name} · {item.resource_type} · capacity {item.capacity}</p>)}
            <form onSubmit={createResource} style={{ display: 'grid', gap: 7 }}>
              <input required maxLength={120} style={control} value={resourceName} onChange={(e) => setResourceName(e.target.value)} placeholder="Room, chair, vehicle…" />
              <select style={control} value={resourceType} onChange={(e) => setResourceType(e.target.value)}><option value="room">Room</option><option value="chair">Chair</option><option value="vehicle">Vehicle</option><option value="equipment">Equipment</option><option value="venue">Venue</option><option value="other">Other</option></select>
              <button disabled={busy}>Add resource</button>
            </form>
          </div>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Assign delivery</h4>
            <form onSubmit={assign} style={{ display: 'grid', gap: 7 }}>
              <select style={control} value={personId} onChange={(e) => setPersonId(e.target.value)}><option value="">No person selected</option>{people.filter((item) => item.is_active).map((item) => <option key={item.id} value={item.id}>{item.display_name}</option>)}</select>
              <select style={control} value={resourceId} onChange={(e) => setResourceId(e.target.value)}><option value="">No resource selected</option>{resources.filter((item) => item.is_active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              <button disabled={busy || (!personId && !resourceId)}>Assign to service</button>
            </form>
            <p style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>{assignments.filter((item) => item.is_active).length} active assignments</p>
          </div>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Service media</h4>
            {media.map((item) => (
              <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 11 }}>
                <span style={{ minWidth: 0, overflowWrap: 'anywhere', color: 'var(--admin-text-secondary)' }}>{item.alt_text}</span>
                <button type="button" disabled={busy} style={action} onClick={() => void removeMedia(item.id)}>Remove</button>
              </div>
            ))}
            <form onSubmit={addMedia} style={{ display: 'grid', gap: 7 }}>
              <input required type="url" pattern="https://.+" style={control} value={mediaUrl} onChange={(e) => setMediaUrl(e.target.value)} placeholder="HTTPS image URL" />
              <input required maxLength={250} style={control} value={mediaAlt} onChange={(e) => setMediaAlt(e.target.value)} placeholder="Image description (alt text)" />
              <input maxLength={500} style={control} value={mediaCaption} onChange={(e) => setMediaCaption(e.target.value)} placeholder="Caption (optional)" />
              <button disabled={busy || !mediaUrl || !mediaAlt}>Add media reference</button>
            </form>
          </div>
          <div style={sectionStyle}>
            <h4 style={titleStyle}>Weekly availability</h4>
            {rules.filter((item) => item.is_active).map((item) => <p key={item.id} style={{ margin: 0, fontSize: 11, color: 'var(--admin-text-secondary)' }}>Day {item.weekday} · {String(item.start_local_time).slice(0, 5)}–{String(item.end_local_time).slice(0, 5)} · {item.timezone}</p>)}
            <form onSubmit={addRule} style={{ display: 'grid', gap: 7 }}>
              <select style={control} value={weekday} onChange={(e) => setWeekday(e.target.value)}>{['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day, index) => <option key={day} value={index}>{day}</option>)}</select>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}><input required type="time" style={control} value={startTime} onChange={(e) => setStartTime(e.target.value)} /><input required type="time" style={control} value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
              <input required style={control} value={timezone} onChange={(e) => setTimezone(e.target.value)} placeholder="IANA timezone, e.g. Africa/Johannesburg" />
              <button disabled={busy}>Add weekly hours</button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
