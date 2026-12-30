import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { customerSupabase } from '../customer-identity/customerAuth';
import { DISCOVERY_MARKETS, getSubcategories } from '../../domain/marketplace/service-taxonomy';

type Offer = {
  id: string; provider_id: string; provider_name: string; amount_minor: number; currency_code: string;
  message: string | null; offer_round: number; created_by_type: 'customer' | 'provider';
  offer_status: string; created_at: string;
};
type CustomerBooking = { id: string; booking_number: string; service_name: string; provider_name: string; starts_at: string; ends_at: string; timezone: string; status: string; amount_minor: number | null; currency_code: string; request_id: string };
type CustomerBooking = {
  id: string; booking_number: string; service_name: string; provider_name: string;
  starts_at: string; ends_at: string; timezone: string; status: string;
  amount_minor: number; currency_code: string;
};
type CustomerRequest = {
  id: string; category_name: string; subcategory_name: string | null;
  delivery_mode: string; locality: string; administrative_area: string | null;
  requested_starts_at: string; requested_ends_at: string; timezone: string;
  public_budget_minor: number | null; public_notes: string | null;
  request_status: string; expires_at: string; offers: Offer[]; waitlist_provider_count: number;
};
const panel: CSSProperties = { border: '1px solid #303238', borderRadius: 18, background: '#191a1f', padding: 18 };
const field: CSSProperties = { width: '100%', border: '1px solid #3a3c43', borderRadius: 10, background: '#111216', color: '#fff', padding: '11px 12px' };
const primary: CSSProperties = { border: 0, borderRadius: 10, background: '#d9f99d', color: '#111216', padding: '10px 14px', fontWeight: 700, cursor: 'pointer' };
const secondary: CSSProperties = { border: '1px solid #42454d', borderRadius: 10, background: '#22242a', color: '#f4f4f5', padding: '9px 12px', fontWeight: 600, cursor: 'pointer' };
const money = (minor: number | null) => minor == null ? 'Not shared' : new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(minor / 100);
const displayTime = (value: string, timezone: string) => new Intl.DateTimeFormat('en-ZA', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone }).format(new Date(value));

export default function ServiceRequestPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [phone, setPhone] = useState('+27');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [categorySlug, setCategorySlug] = useState('beauty-grooming');
  const [subcategorySlug, setSubcategorySlug] = useState('nails-and-nail-art');
  const [deliveryMode, setDeliveryMode] = useState('at_customer');
  const [contactName, setContactName] = useState('');
  const [locality, setLocality] = useState('');
  const [administrativeArea, setAdministrativeArea] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [serviceDate, setServiceDate] = useState('');
  const [serviceTime, setServiceTime] = useState('10:00');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [exactAddress, setExactAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [publicBudget, setPublicBudget] = useState('');
  const [privateBudget, setPrivateBudget] = useState('');
  const [disclosureConsent, setDisclosureConsent] = useState(false);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState('');
  const [counterAmounts, setCounterAmounts] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void customerSupabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session); });
    const { data: { subscription } } = customerSupabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const api = useCallback(async (url: string, options: RequestInit = {}) => {
    if (!session?.access_token) throw new Error('Verify your phone number to continue.');
    const response = await fetch(url, {
      ...options,
      headers: {
        Authorization: 'Bearer ' + session.access_token,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers || {}),
      },
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error || 'Service request failed.');
    return payload;
  }, [session]);

  const loadRequests = useCallback(async () => {
    if (!session) return;
    try {
      const [payload, bookingPayload] = await Promise.all([
        api('/api/provider-bookings?view=my_requests'),
        api('/api/provider-bookings?view=my_bookings'),
      ]);
      setRequests(Array.isArray(payload.requests) ? payload.requests : []);
      setBookings(Array.isArray(bookingPayload.bookings) ? bookingPayload.bookings : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your requests.');
    }
  }, [api, session]);
  useEffect(() => { void loadRequests(); void loadBookings(); }, [loadRequests, loadBookings]);

  const loadBookings = useCallback(async () => {
    if (!session) return;
    try {
      const payload = await api('/api/provider-bookings?view=my_bookings');
      setBookings(Array.isArray(payload.bookings) ? payload.bookings : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load your bookings.');
    }
  }, [api, session]);

  const subcategories = useMemo(() => getSubcategories(categorySlug), [categorySlug]);

  async function sendOtp(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    const result = await customerSupabase.auth.signInWithOtp({ phone: phone.trim() });
    if (result.error) setError(result.error.message);
    else { setOtpSent(true); setNotice('A verification code was sent to your phone.'); }
    setBusy(false);
  }
  async function verifyOtp(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    const result = await customerSupabase.auth.verifyOtp({ phone: phone.trim(), token: otp.trim(), type: 'sms' });
    if (result.error) setError(result.error.message);
    else { setSession(result.data.session); setOtpSent(false); setOtp(''); }
    setBusy(false);
  }

  function useApproximateLocation() {
    setError('');
    if (!navigator.geolocation) { setError('Location is not available in this browser. You can still match by locality.'); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude });
        setNotice('Approximate coordinates are saved privately for radius matching. Providers only receive a rounded distance.');
      },
      () => setError('Location permission was not granted. You can continue with locality matching.'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  async function submitRequest(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    if (!serviceDate || !locality.trim()) { setError('Choose a service date and enter your locality.'); setBusy(false); return; }
    const start = new Date(serviceDate + 'T' + serviceTime + ':00+02:00');
    const end = new Date(start.getTime() + Number(durationMinutes) * 60000);
    if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime())) { setError('The requested service time is invalid.'); setBusy(false); return; }
    const idempotencyKey = crypto.randomUUID();
    try {
      const payload = await api('/api/provider-bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({
          action: 'create_request', categorySlug, subcategorySlug: subcategorySlug || null,
          deliveryMode, locality: locality.trim(), administrativeArea: administrativeArea.trim() || null,
          postalCode: postalCode.trim() || null, countryCode: 'ZA',
          startsAt: start.toISOString(), endsAt: end.toISOString(), timezone: 'Africa/Johannesburg',
          contactName: contactName.trim(), exactAddressLine1: exactAddress.trim() || null,
          notes: notes.trim() || null,
          publicBudgetMinor: publicBudget === '' ? null : Math.round(Number(publicBudget) * 100),
          privateBudgetCeilingMinor: privateBudget === '' ? null : Math.round(Number(privateBudget) * 100),
          disclosureConsent,
          ...(coordinates ? { latitude: coordinates.latitude, longitude: coordinates.longitude } : {}),
          ...(radiusKm && coordinates ? { radiusKm: Number(radiusKm) } : {}),
        }),
      });
      setNotice('Your request was created and sent to ' + payload.recipient_count + ' eligible provider(s). Exact address and contact details were not included in the provider broadcast.');
      setNotes(''); setExactAddress(''); setPublicBudget(''); setPrivateBudget('');
      await loadRequests();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to create service request.');
    } finally { setBusy(false); }
  }

  async function customerAction(body: Record<string, unknown>) {
    setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify(body) });
      setNotice(body.action === 'accept_offer' ? 'Provider offer accepted. The booking has been created.' : 'Counter-offer sent to the provider.');
      await Promise.all([loadRequests(), loadBookings()]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Request update failed.'); }
    finally { setBusy(false); }
  }


  async function customerBookingAction(booking: CustomerBooking, action: string) {
    setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'PATCH',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action, bookingId: booking.id }),
      });
      setNotice('Booking updated.');
      await loadRequests();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Booking update failed.'); }
    finally { setBusy(false); }
  }

  async function customerBookingAction(bookingId: string, action: 'customer_cancel_booking' | 'customer_dispute_booking') {
    setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'PATCH',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action, bookingId }),
      });
      setNotice(action === 'customer_cancel_booking' ? 'Booking cancelled.' : 'Booking dispute opened.');
      await Promise.all([loadBookings(), loadRequests()]);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Booking update failed.'); }
    finally { setBusy(false); }
  }

  async function cancelRequest(requestId: string) {
    setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', { method: 'POST', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ action: 'cancel_request', requestId }) });
      setNotice('Your request has been cancelled.');
      await loadRequests();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to cancel request.'); }
    finally { setBusy(false); }
  }

  async function signOut() {
    await customerSupabase.auth.signOut();
    setSession(null); setRequests([]); setBookings([]);
  }

  return (
    <main className="min-h-screen bg-[#111216] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-200">Simatu service requests</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Request a service</h1>
            <p className="mt-2 text-sm text-zinc-400">Send one request to eligible independent providers. Exact address and direct contact stay private until acceptance and your consent.</p>
          </div>
          <div className="flex gap-2">
            <a href="/" style={secondary}>Marketplace</a>
            <a href="/provider" style={secondary}>Provider workspace</a>
            {session && <button style={secondary} onClick={() => void signOut()}>Sign out</button>}
          </div>
        </header>

        {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-lime-900 bg-lime-950/30 p-3 text-sm text-lime-100">{notice}</p>}

        {!session ? (
          <section style={panel} className="max-w-xl space-y-4">
            <h2 className="text-xl font-semibold">Verify your phone</h2>
            <p className="text-sm text-zinc-400">Requests require a verified phone number. This step does not create a customer account.</p>
            {!otpSent ? (
              <form onSubmit={sendOtp} className="space-y-3">
                <label className="block text-sm">Mobile number<input style={field} className="mt-1" value={phone} onChange={(event) => setPhone(event.target.value)} autoComplete="tel" /></label>
                <button style={primary} disabled={busy}>Send verification code</button>
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="space-y-3">
                <label className="block text-sm">Verification code<input style={field} className="mt-1" value={otp} onChange={(event) => setOtp(event.target.value)} inputMode="numeric" autoComplete="one-time-code" /></label>
                <button style={primary} disabled={busy}>Verify phone</button>
              </form>
            )}
          </section>
        ) : (
          <>
            <section style={panel}>
              <h2 className="mb-4 text-xl font-semibold">Tell providers what you need</h2>
              <form onSubmit={submitRequest} className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm">Service category
                  <select style={field} className="mt-1" value={categorySlug} onChange={(event) => {
                    setCategorySlug(event.target.value);
                    setSubcategorySlug(getSubcategories(event.target.value)[0]?.id || '');
                  }}>
                    {DISCOVERY_MARKETS.map((item) => <option key={item.id} value={item.id}>{item.category}</option>)}
                  </select>
                </label>
                <label className="block text-sm">Service type
                  <select style={field} className="mt-1" value={subcategorySlug} onChange={(event) => setSubcategorySlug(event.target.value)}>
                    <option value="">General category request</option>
                    {subcategories.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                  </select>
                </label>
                <label className="block text-sm">Delivery
                  <select style={field} className="mt-1" value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value)}>
                    <option value="at_customer">Provider comes to me</option>
                    <option value="at_provider">I visit the provider</option>
                    <option value="remote">Remote service</option>
                    <option value="venue">At a venue</option>
                    <option value="hybrid">Flexible / hybrid</option>
                  </select>
                </label>
                <label className="block text-sm">Your name
                  <input style={field} className="mt-1" value={contactName} onChange={(event) => setContactName(event.target.value)} required minLength={2} maxLength={120} />
                </label>
                <label className="block text-sm">Locality / suburb
                  <input style={field} className="mt-1" value={locality} onChange={(event) => setLocality(event.target.value)} placeholder="e.g. Sandton" required maxLength={120} />
                </label>
                <label className="block text-sm">City / administrative area
                  <input style={field} className="mt-1" value={administrativeArea} onChange={(event) => setAdministrativeArea(event.target.value)} placeholder="e.g. Johannesburg" maxLength={120} />
                </label>
                <label className="block text-sm">Postal code
                  <input style={field} className="mt-1" value={postalCode} onChange={(event) => setPostalCode(event.target.value)} maxLength={20} />
                </label>
                <label className="block text-sm">Date
                  <input style={field} className="mt-1" type="date" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} required />
                </label>
                <label className="block text-sm">Start time (Johannesburg)
                  <input style={field} className="mt-1" type="time" value={serviceTime} onChange={(event) => setServiceTime(event.target.value)} required />
                </label>
                <label className="block text-sm">Expected duration (minutes)
                  <input style={field} className="mt-1" type="number" min="15" max="10080" step="15" value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} required />
                </label>
                {deliveryMode === 'at_customer' && (
                  <label className="block text-sm md:col-span-2">Exact service address (private)
                    <input style={field} className="mt-1" value={exactAddress} onChange={(event) => setExactAddress(event.target.value)} required maxLength={240} placeholder="Street address and unit" />
                  </label>
                )}
                <div className="space-y-2 md:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><p className="text-sm font-medium">Optional radius matching</p><p className="text-xs text-zinc-500">Your coordinates remain private. Providers only see rounded distance.</p></div>
                    <button type="button" style={secondary} onClick={useApproximateLocation}>Use approximate location</button>
                  </div>
                  {coordinates && <p className="text-xs text-lime-200">Approximate location ready for matching.</p>}
                  <select style={field} value={radiusKm} onChange={(event) => setRadiusKm(event.target.value)}>
                    <option value="">Match by locality only</option>
                    <option value="5">Within 5 km</option><option value="10">Within 10 km</option>
                    <option value="25">Within 25 km</option><option value="50">Within 50 km</option><option value="100">Within 100 km</option>
                  </select>
                </div>
                <label className="block text-sm">Budget to show providers (ZAR)
                  <input style={field} className="mt-1" type="number" min="0" step="0.01" value={publicBudget} onChange={(event) => setPublicBudget(event.target.value)} placeholder="Optional, visible to matched providers" />
                </label>
                <label className="block text-sm">Private maximum budget (ZAR)
                  <input style={field} className="mt-1" type="number" min="0" step="0.01" value={privateBudget} onChange={(event) => setPrivateBudget(event.target.value)} placeholder="Only used to validate your counter-offers" />
                </label>
                <label className="block text-sm md:col-span-2">Service details (do not include contact details or exact address)
                  <textarea style={field} className="mt-1 min-h-24" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={2000} placeholder="Describe the work you need done." />
                </label>
                <label className="flex items-start gap-2 text-sm text-zinc-300 md:col-span-2">
                  <input type="checkbox" checked={disclosureConsent} required={deliveryMode === 'at_customer'} onChange={(event) => setDisclosureConsent(event.target.checked)} />
                  I consent to releasing my contact details and exact address to the provider who wins this request, after acceptance. Required for home visits.
                </label>
                <div className="md:col-span-2">
                  <button style={primary} disabled={busy}>Send service request</button>
                </div>
              </form>
            </section>


            <section style={panel} className="space-y-4">
              <h2 className="text-xl font-semibold">Your service bookings</h2>
              {!bookings.length ? <p className="text-sm text-zinc-500">Accepted requests will appear here as bookings.</p> : (
                <div className="space-y-3">
                  {bookings.map((booking) => (
                    <article key={booking.id} className="rounded-xl border border-zinc-700 bg-[#111216] p-4">
                      <div className="flex flex-wrap justify-between gap-2">
                        <h3 className="font-semibold">{booking.service_name}</h3>
                        <span className="text-sm capitalize text-lime-200">{booking.status.replace('_', ' ')}</span>
                      </div>
                      <p className="mt-1 text-sm text-zinc-400">Provider: {booking.provider_name} · {booking.booking_number}</p>
                      <p className="mt-1 text-sm">{displayTime(booking.starts_at, booking.timezone)} – {displayTime(booking.ends_at, booking.timezone)}</p>
                      <p className="mt-1 text-sm text-zinc-400">{money(booking.amount_minor)}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {['requested','confirmed'].includes(booking.status) && <button style={secondary} disabled={busy} onClick={() => void customerBookingAction(booking, 'customer_cancel_booking')}>Cancel booking</button>}
                        {['confirmed','in_progress','completed','no_show'].includes(booking.status) && <button style={secondary} disabled={busy} onClick={() => void customerBookingAction(booking, 'customer_dispute_booking')}>Raise dispute</button>}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section style={panel} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Your requests and offers</h2>
                <button style={secondary} onClick={() => void loadRequests()}>Refresh</button>
              </div>
              {!requests.length ? <p className="text-sm text-zinc-500">You have not created a service request yet.</p> : (
                <div className="space-y-3">
                  {requests.map((item) => (
                    <article key={item.id} className="rounded-xl border border-zinc-700 bg-[#111216] p-4">
                      <div className="flex flex-wrap justify-between gap-2">
                        <h3 className="font-semibold">{item.category_name}{item.subcategory_name ? ' · ' + item.subcategory_name : ''}</h3>
                        <span className="text-xs capitalize text-lime-200">{item.request_status}</span>
                      </div>
                      <p className="mt-1 text-sm text-zinc-400">{item.locality}{item.administrative_area ? ', ' + item.administrative_area : ''} · {item.delivery_mode.replace('_', ' ')}</p>
                      <p className="text-sm text-zinc-400">{displayTime(item.requested_starts_at, item.timezone)} – {displayTime(item.requested_ends_at, item.timezone)}</p>
                      {item.public_notes && <p className="mt-2 text-sm">{item.public_notes}</p>}
                      <p className="mt-2 text-xs text-zinc-500">Public budget: {money(item.public_budget_minor)} · Expires {displayTime(item.expires_at, item.timezone)}</p>
                      {item.waitlist_provider_count > 0 && <p className="mt-1 text-xs text-lime-200">Waiting with {item.waitlist_provider_count} provider(s). This is not a confirmed booking.</p>}
                      {item.offers?.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {item.offers.map((offer) => (
                            <div key={offer.id} className="rounded-lg border border-zinc-700 p-3">
                              <div className="flex flex-wrap justify-between gap-2 text-sm">
                                <span>{offer.created_by_type === 'provider' ? 'Offer from ' + offer.provider_name : 'Your counter-offer'} · Round {offer.offer_round}</span>
                                <strong>{money(offer.amount_minor)}</strong>
                              </div>
                              {offer.message && <p className="mt-1 text-sm text-zinc-400">{offer.message}</p>}
                              {offer.created_by_type === 'provider' && offer.offer_status === 'proposed' && item.request_status === 'offered' && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  <button style={primary} disabled={busy} onClick={() => void customerAction({ action: 'accept_offer', requestId: item.id, offerId: offer.id, idempotencyKey: crypto.randomUUID() })}>Accept offer</button>
                                  <input style={field} className="max-w-36" type="number" min="0" step="0.01" placeholder="Counter ZAR" value={counterAmounts[offer.id] || ''} onChange={(event) => setCounterAmounts((current) => ({ ...current, [offer.id]: event.target.value }))} />
                                  <button style={secondary} disabled={busy || !counterAmounts[offer.id]} onClick={() => void customerAction({ action: 'counter_offer', requestId: item.id, offerId: offer.id, amountMinor: Math.round(Number(counterAmounts[offer.id]) * 100) })}>Counter</button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {['open','offered'].includes(item.request_status) && (
                        <button className="mt-3" style={secondary} disabled={busy} onClick={() => void cancelRequest(item.id)}>Cancel request</button>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section style={panel} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">Your confirmed bookings</h2>
                <button style={secondary} onClick={() => void loadBookings()}>Refresh</button>
              </div>
              {!bookings.length ? <p className="text-sm text-zinc-500">Accepted service requests will appear here as bookings.</p> : (
                <div className="space-y-3">
                  {bookings.map((booking) => (
                    <article key={booking.id} className="rounded-xl border border-zinc-700 bg-[#111216] p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <h3 className="font-semibold">{booking.service_name}</h3>
                          <p className="text-sm text-zinc-400">{booking.provider_name} · {booking.booking_number}</p>
                        </div>
                        <span className="text-xs capitalize text-lime-200">{booking.status.replace('_', ' ')}</span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-400">{displayTime(booking.starts_at, booking.timezone)} – {displayTime(booking.ends_at, booking.timezone)}</p>
                      <p className="mt-1 text-sm">{money(booking.amount_minor)}</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {booking.status === 'confirmed' && new Date(booking.starts_at).getTime() > Date.now() && (
                          <button style={secondary} disabled={busy} onClick={() => void customerBookingAction(booking.id, 'customer_cancel_booking')}>Cancel booking</button>
                        )}
                        {['confirmed','in_progress','completed','no_show'].includes(booking.status) && (
                          <button style={secondary} disabled={busy} onClick={() => void customerBookingAction(booking.id, 'customer_dispute_booking')}>Raise a dispute</button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
