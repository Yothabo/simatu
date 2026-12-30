import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { customerSupabase } from '../../systems/customer-identity/customerAuth';
import { DISCOVERY_MARKETS, getSubcategories } from '../../domain/marketplace/service-taxonomy';

type Membership = {
  provider_id: string;
  provider_type: 'individual' | 'business';
  display_name: string;
  member_role: string;
  membership_status: string;
  provider_status: string;
  profile_status: string | null;
};
type ProviderCategory = { category_slug: string; name: string; participation_status: string };
type ProviderLocation = { id: string; name: string; location_type: string; locality: string; administrative_area: string | null; country_code: string; has_coordinates: boolean; public_address: boolean };
type ProviderService = {
  id: string; name: string; status: string; service_category_slug: string;
  service_subcategory_slug: string | null; delivery_mode: string;
  has_availability: boolean; prices: Array<{ price_type: string; amount_minor: number | null }>;
};
type RequestItem = {
  request_id: string; recipient_id: string; service_id: string; service_name: string;
  category_name: string; subcategory_name: string | null; delivery_mode: string;
  locality: string; administrative_area: string | null; requested_starts_at: string;
  requested_ends_at: string; timezone: string; public_budget_minor: number | null;
  public_notes: string | null; expires_at: string; distance_km: number | null;
  price_type: string | null; service_amount_minor: number | null;
  estimated_commission_minor: number | null; estimated_provider_net_minor: number | null;
  commission_available_minor: number; commission_topup_required_minor: number | null;
  commission_policy_id: string | null; commission_basis_points: number | null;
  negotiation_enabled: boolean;
  customer_counter_offer_id: string | null;
  customer_counter_offer_minor: number | null;
};
type WaitlistItem = { waitlist_id: string; request_id: string; service_id: string; service_name: string; category_name: string; subcategory_name: string | null; delivery_mode: string; locality: string; administrative_area: string | null; requested_starts_at: string; requested_ends_at: string; timezone: string; public_budget_minor: number | null; public_notes: string | null; expires_at: string; waitlist_status: string };
type Booking = {
  id: string; booking_number: string; service_name: string; customer_name: string;
  customer_email: string | null; customer_phone: string | null; starts_at: string;
  ends_at: string; timezone: string; status: string; amount_minor: number | null;
  currency_code: string; request_id: string | null;
};
type ReleasedDetails = {
  contact_name: string; contact_email: string | null; contact_phone: string | null;
  exact_address_line_1: string | null; exact_address_line_2: string | null;
};
type CommissionAccount = { currency_code: string; available_minor: number; held_minor: number; captured_minor: number; is_reconciled: boolean; topups_enabled: boolean };
type CommissionStatement = { id: string; period_start: string; period_end: string; journal_cutoff_at: string; version: number; booking_count: number; gross_service_value_minor: number; commission_captured_minor: number; commission_held_minor: number; commission_released_minor: number; verified_topups_minor: number; opening_available_minor: number; closing_available_minor: number; opening_held_minor: number; closing_held_minor: number; high_level_allocations: Record<string, number> };

const panel: CSSProperties = {
  border: '1px solid #303238', borderRadius: 18, background: '#191a1f', padding: 18,
};
const field: CSSProperties = {
  width: '100%', border: '1px solid #3a3c43', borderRadius: 10, background: '#111216',
  color: '#fff', padding: '11px 12px', outline: 'none',
};
const primary: CSSProperties = {
  border: 0, borderRadius: 10, background: '#d9f99d', color: '#111216',
  padding: '10px 14px', fontWeight: 700, cursor: 'pointer',
};
const secondary: CSSProperties = {
  border: '1px solid #42454d', borderRadius: 10, background: '#22242a',
  color: '#f4f4f5', padding: '9px 12px', fontWeight: 600, cursor: 'pointer',
};
const money = (minor: number | null | undefined) => minor == null
  ? 'Not configured'
  : new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(minor / 100);
const displayTime = (value: string, timezone: string) => new Intl.DateTimeFormat('en-ZA', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: timezone,
}).format(new Date(value));

export default function ProviderPortalPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [phone, setPhone] = useState('+27');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [providerId, setProviderId] = useState('');
  const [providerName, setProviderName] = useState('');
  const [providerDescription, setProviderDescription] = useState('');
  const [providerType, setProviderType] = useState<'individual' | 'business'>('individual');
  const [categories, setCategories] = useState<ProviderCategory[]>([]);
  const [locations, setLocations] = useState<ProviderLocation[]>([]);
  const [services, setServices] = useState<ProviderService[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [commissionAccount, setCommissionAccount] = useState<CommissionAccount | null>(null);
  const [commissionStatements, setCommissionStatements] = useState<CommissionStatement[]>([]);
  const [selectedCommissionStatement, setSelectedCommissionStatement] = useState<CommissionStatement | null>(null);
  const [commissionStatementLines, setCommissionStatementLines] = useState<Array<{ line_type: string; source_id: string | null; description: string; amount_minor: number; details: Record<string, unknown> }>>([]);
  const [released, setReleased] = useState<Record<string, ReleasedDetails>>({});
  const [rescheduleValues, setRescheduleValues] = useState<Record<string, string>>({});
  const [categorySlug, setCategorySlug] = useState('beauty-grooming');
  const [subcategorySlug, setSubcategorySlug] = useState('nails-and-nail-art');
  const [serviceName, setServiceName] = useState('');
  const [serviceDescription, setServiceDescription] = useState('');
  const [deliveryMode, setDeliveryMode] = useState('at_provider');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [priceType, setPriceType] = useState('fixed');
  const [priceAmount, setPriceAmount] = useState('');
  const [negotiationEnabled, setNegotiationEnabled] = useState(false);
  const [minimumOffer, setMinimumOffer] = useState('');
  const [maximumOffer, setMaximumOffer] = useState('');
  const [availabilityServiceId, setAvailabilityServiceId] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [locationLocality, setLocationLocality] = useState('');
  const [locationArea, setLocationArea] = useState('');
  const [locationPostal, setLocationPostal] = useState('');
  const [locationCoordinates, setLocationCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);
  const [coverageType, setCoverageType] = useState('locality');
  const [coverageLocality, setCoverageLocality] = useState('');
  const [coverageArea, setCoverageArea] = useState('');
  const [coveragePostal, setCoveragePostal] = useState('');
  const [coverageLocationId, setCoverageLocationId] = useState('');
  const [weekday, setWeekday] = useState('1');
  const [startLocalTime, setStartLocalTime] = useState('09:00');
  const [endLocalTime, setEndLocalTime] = useState('17:00');
  const [proposalAmounts, setProposalAmounts] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void customerSupabase.auth.getSession().then(({ data }) => {
      if (active) setSession(data.session);
    });
    const { data: { subscription } } = customerSupabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  const api = useCallback(async (url: string, options: RequestInit = {}) => {
    if (!session?.access_token) throw new Error('Sign in with a verified phone number first.');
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
    if (!response.ok) throw new Error(payload.error || 'Provider operation failed.');
    return payload;
  }, [session]);

  const loadMemberships = useCallback(async () => {
    if (!session) return;
    try {
      const payload = await api('/api/provider-profile?view=memberships');
      const rows = Array.isArray(payload.memberships) ? payload.memberships as Membership[] : [];
      setMemberships(rows);
      if (!providerId && rows.length === 1) setProviderId(rows[0].provider_id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load provider memberships.');
    }
  }, [api, providerId, session]);

  const refreshProvider = useCallback(async () => {
    if (!providerId || !session) return;
    setBusy(true);
    setError('');
    try {
      const canViewCommission = ['owner', 'admin'].includes(
        memberships.find((membership) => membership.provider_id === providerId)?.member_role || '',
      );
      const [categoryPayload, locationPayload, servicePayload, requestPayload, waitlistPayload, bookingPayload, commissionPayload, statementPayload] = await Promise.all([
        api('/api/provider-bookings?view=provider_categories&providerId=' + encodeURIComponent(providerId)),
        api('/api/provider-bookings?view=provider_locations&providerId=' + encodeURIComponent(providerId)),
        api('/api/provider-bookings?view=provider_services&providerId=' + encodeURIComponent(providerId)),
        api('/api/provider-bookings?view=request_feed&providerId=' + encodeURIComponent(providerId)),
        api('/api/provider-bookings?view=waitlist_feed&providerId=' + encodeURIComponent(providerId)),
        api('/api/provider-bookings?view=provider_bookings&providerId=' + encodeURIComponent(providerId)),
        canViewCommission ? api('/api/provider-bookings?view=commission_account&providerId=' + encodeURIComponent(providerId)) : Promise.resolve({ account: null }),
        canViewCommission ? api('/api/provider-bookings?view=commission_statements&providerId=' + encodeURIComponent(providerId)) : Promise.resolve({ statements: [] }),
      ]);
      setCategories(categoryPayload.categories || []);
      setLocations(locationPayload.locations || []);
      setServices(servicePayload.services || []);
      setRequests(requestPayload.requests || []);
      setWaitlist(waitlistPayload.waitlist || []);
      setBookings(bookingPayload.bookings || []);
      setCommissionAccount(commissionPayload.account || null);
      setCommissionStatements(statementPayload.statements || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to refresh provider operations.');
    } finally {
      setBusy(false);
    }
  }, [api, memberships, providerId, session]);

  useEffect(() => { void loadMemberships(); }, [loadMemberships]);
  useEffect(() => { void refreshProvider(); }, [refreshProvider]);

  const selectedMembership = useMemo(
    () => memberships.find((item) => item.provider_id === providerId) || null,
    [memberships, providerId],
  );
  const canOperate = ['owner', 'admin', 'operations', 'worker'].includes(selectedMembership?.member_role || '');
  const canManageProvider = ['owner', 'admin'].includes(selectedMembership?.member_role || '');
  const canManageOperations = ['owner', 'admin', 'operations'].includes(selectedMembership?.member_role || '');
  const subcategories = getSubcategories(categorySlug);

  async function sendOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(''); setNotice('');
    const result = await customerSupabase.auth.signInWithOtp({ phone: phone.trim() });
    if (result.error) setError(result.error.message);
    else { setOtpSent(true); setNotice('A verification code has been sent to your phone.'); }
    setBusy(false);
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    const result = await customerSupabase.auth.verifyOtp({ phone: phone.trim(), token: otp.trim(), type: 'sms' });
    if (result.error) setError(result.error.message);
    else { setSession(result.data.session); setOtpSent(false); setOtp(''); }
    setBusy(false);
  }

  async function createProvider(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api('/api/provider-profile', {
        method: 'POST',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action: 'create_provider', providerType, displayName: providerName }),
      });
      setNotice('Provider identity created in draft. Apply for service categories and submit the profile for review.');
      await loadMemberships();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Provider onboarding failed.'); }
    finally { setBusy(false); }
  }

  async function applyCategory(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'POST', body: JSON.stringify({ action: 'request_service_category', providerId, categorySlug }),
      });
      setNotice('Category application submitted for platform review.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Category application failed.'); }
    finally { setBusy(false); }
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/api/provider-profile', {
        method: 'PATCH',
        body: JSON.stringify({ action: 'update_provider_profile', providerId, display_name: providerName || selectedMembership?.display_name, description: providerDescription }),
      });
      setNotice('Provider profile saved.');
      await loadMemberships();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Profile update failed.'); }
    finally { setBusy(false); }
  }

  async function submitProfile() {
    setBusy(true); setError('');
    try {
      await api('/api/provider-profile', {
        method: 'POST', body: JSON.stringify({ action: 'submit_provider_profile', providerId }),
      });
      setNotice('Provider profile submitted for review.');
      await loadMemberships();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Profile submission failed.'); }
    finally { setBusy(false); }
  }

  async function createService(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const created = await api('/api/provider-bookings', {
        method: 'POST',
        body: JSON.stringify({
          action: 'create_service', providerId, categorySlug, subcategorySlug,
          name: serviceName, description: serviceDescription, deliveryMode,
          deliveryModel: 'appointment', durationMinutes: Number(durationMinutes),
          priceType, amountMinor: priceType === 'quote_required' ? null : Math.round(Number(priceAmount) * 100),
          negotiationEnabled,
        }),
      });
      if (negotiationEnabled && (minimumOffer !== '' || maximumOffer !== '')) {
        await api('/api/provider-bookings', {
          method: 'POST',
          body: JSON.stringify({
            action: 'set_negotiation_bounds', providerId, serviceId: created.service.id,
            minimumOfferMinor: minimumOffer === '' ? null : Math.round(Number(minimumOffer) * 100),
            maximumOfferMinor: maximumOffer === '' ? null : Math.round(Number(maximumOffer) * 100),
          }),
        });
      }
      setServiceName(''); setServiceDescription(''); setMinimumOffer(''); setMaximumOffer(''); setNotice('Draft service created. It remains unpublished until provider and category reviews are complete.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Service creation failed.'); }
    finally { setBusy(false); }
  }


  async function saveLocation(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const payload = await api('/api/provider-bookings', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_provider_location', providerId, name: locationName,
          addressLine1: locationAddress || null, locality: locationLocality,
          administrativeArea: locationArea || null, postalCode: locationPostal || null,
          countryCode: 'ZA',
          ...(locationCoordinates || {}),
        }),
      });
      setCoverageLocationId(payload.location.id);
      setLocationName(''); setLocationAddress('');
      setNotice('Private provider location saved.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Location save failed.'); }
    finally { setBusy(false); }
  }

  async function saveCoverage(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_service_coverage', providerId, serviceId: availabilityServiceId,
          coverageType,
          ...(coverageType === 'location' ? { locationId: coverageLocationId } : {}),
          ...(coverageType !== 'location' ? { countryCode: 'ZA' } : {}),
          ...(coverageType === 'locality' ? { locality: coverageLocality } : {}),
          ...(coverageType === 'administrative_area' ? { administrativeArea: coverageArea } : {}),
          ...(coverageType === 'postal_code' ? { postalCode: coveragePostal } : {}),
        }),
      });
      setNotice('Service coverage saved.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Coverage save failed.'); }
    finally { setBusy(false); }
  }

  function useProviderLocation() {
    if (!navigator.geolocation) { setError('Location is not available in this browser.'); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => setLocationCoordinates({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => setError('Location permission was not granted. Locality matching remains available.'),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  async function saveAvailability(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_availability', providerId, serviceId: availabilityServiceId,
          weekday: Number(weekday), startLocalTime, endLocalTime, timezone: 'Africa/Johannesburg',
        }),
      });
      setNotice('Weekly availability rule saved.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Availability update failed.'); }
    finally { setBusy(false); }
  }

  async function requestAction(item: RequestItem, action: string) {
    setBusy(true); setError('');
    try {
      const amount = Number(proposalAmounts[item.request_id]);
      await api('/api/provider-bookings', {
        method: 'PATCH',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          action, providerId, requestId: item.request_id,
          ...(action === 'propose_price' ? { amountMinor: Math.round(amount * 100) } : {}),
        }),
      });
      setNotice(action === 'decline_request' ? 'Request declined.' : 'Request action completed.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Request action failed.'); }
    finally { setBusy(false); }
  }


  async function rescheduleBooking(booking: Booking) {
    const localValue = rescheduleValues[booking.id];
    if (!localValue) { setError('Choose a new booking date and time.'); return; }
    const start = new Date(localValue);
    const duration = new Date(booking.ends_at).getTime() - new Date(booking.starts_at).getTime();
    const end = new Date(start.getTime() + duration);
    if (!Number.isFinite(start.getTime()) || start.getTime() <= Date.now()) {
      setError('Choose a valid future booking time.');
      return;
    }
    setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'PATCH',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({
          action: 'reschedule_booking', providerId, bookingId: booking.id,
          startsAt: start.toISOString(), endsAt: end.toISOString(),
        }),
      });
      setNotice('Booking rescheduled and availability revalidated.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Booking reschedule failed.'); }
    finally { setBusy(false); }
  }

  async function bookingAction(booking: Booking, action: string) {
    setBusy(true); setError('');
    try {
      await api('/api/provider-bookings', {
        method: 'PATCH',
        headers: { 'Idempotency-Key': crypto.randomUUID() },
        body: JSON.stringify({ action, providerId, bookingId: booking.id }),
      });
      setNotice('Booking updated.');
      await refreshProvider();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Booking update failed.'); }
    finally { setBusy(false); }
  }

  async function showPrivateDetails(booking: Booking) {
    setError('');
    try {
      const payload = await api('/api/provider-bookings?view=booking_private_details&providerId='
        + encodeURIComponent(providerId) + '&bookingId=' + encodeURIComponent(booking.id));
      setReleased((current) => ({ ...current, [booking.id]: payload.details }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Private details are not available.'); }
  }

  async function openCommissionStatement(statementId: string) {
    try {
      const payload = await api('/api/provider-bookings?view=commission_statement&providerId='
        + encodeURIComponent(providerId) + '&statementId=' + encodeURIComponent(statementId));
      setSelectedCommissionStatement(payload.statement || null);
      setCommissionStatementLines(payload.lines || []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load commission statement.');
    }
  }

  function downloadCommissionStatementCsv() {
    if (!selectedCommissionStatement) return;
    const statement = selectedCommissionStatement;
    const rows: Array<Array<string | number>> = [
      ['section', 'field', 'value'],
      ['statement', 'period_start', statement.period_start],
      ['statement', 'period_end', statement.period_end],
      ['statement', 'version', statement.version],
      ['statement', 'journal_cutoff_at', statement.journal_cutoff_at],
      ['balance', 'opening_available_minor', statement.opening_available_minor],
      ['balance', 'closing_available_minor', statement.closing_available_minor],
      ['balance', 'opening_held_minor', statement.opening_held_minor],
      ['balance', 'closing_held_minor', statement.closing_held_minor],
      ['summary', 'booking_count', statement.booking_count],
      ['summary', 'gross_service_value_minor', statement.gross_service_value_minor],
      ['summary', 'commission_captured_minor', statement.commission_captured_minor],
      ['summary', 'commission_held_minor', statement.commission_held_minor],
      ['summary', 'commission_released_minor', statement.commission_released_minor],
      ['summary', 'verified_topups_minor', statement.verified_topups_minor],
    ];
    for (const [category, amount] of Object.entries(statement.high_level_allocations || {})) {
      rows.push(['allocation', category, amount]);
    }
    rows.push(['line_type', 'source_id', 'description', 'amount_minor']);
    for (const line of commissionStatementLines) {
      rows.push([line.line_type, line.source_id || '', line.description, line.amount_minor]);
    }
    const csv = rows.map((row) => row.map((value) => {
      const field = String(value ?? '');
      return '"' + field.replace(/"/g, '""') + '"';
    }).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const periodParts = new Intl.DateTimeFormat('en', {
      year: 'numeric', month: '2-digit', timeZone: 'Africa/Johannesburg',
    }).formatToParts(new Date(statement.period_start));
    const period = periodParts.find((part) => part.type === 'year')?.value + '-'
      + periodParts.find((part) => part.type === 'month')?.value;
    anchor.href = objectUrl;
    anchor.download = 'simatu-commission-statement-' + period + '-v' + statement.version + '.csv';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  }

  async function signOut() {
    await customerSupabase.auth.signOut();
    setSession(null); setMemberships([]); setProviderId('');
  }

  return (
    <main className="min-h-screen bg-[#111216] px-4 py-8 text-white sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-lime-200">Simatu provider network</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">Provider workspace</h1>
            <p className="mt-2 text-sm text-zinc-400">Manage your services, availability, requests and bookings.</p>
          </div>
          <div className="flex gap-2">
            <a href="/" style={secondary}>Marketplace</a>
            {session && <button type="button" style={secondary} onClick={() => void signOut()}>Sign out</button>}
          </div>
        </header>

        {error && <p role="alert" className="rounded-xl border border-rose-900 bg-rose-950/40 p-3 text-sm text-rose-200">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-lime-900 bg-lime-950/30 p-3 text-sm text-lime-100">{notice}</p>}

        {!session ? (
          <section style={panel} className="max-w-xl space-y-4">
            <h2 className="text-xl font-semibold">Verify your phone</h2>
            <p className="text-sm text-zinc-400">Provider access uses your verified Simatu identity. This does not create a customer account.</p>
            {!otpSent ? (
              <form onSubmit={sendOtp} className="space-y-3">
                <label className="block text-sm">Mobile number
                  <input style={field} className="mt-1" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+27..." autoComplete="tel" />
                </label>
                <button style={primary} disabled={busy}>Send verification code</button>
              </form>
            ) : (
              <form onSubmit={verifyOtp} className="space-y-3">
                <label className="block text-sm">Verification code
                  <input style={field} className="mt-1" value={otp} onChange={(event) => setOtp(event.target.value)} inputMode="numeric" autoComplete="one-time-code" />
                </label>
                <button style={primary} disabled={busy}>Verify and continue</button>
              </form>
            )}
          </section>
        ) : (
          <>
            {memberships.length === 0 ? (
              <section style={panel} className="max-w-xl space-y-4">
                <h2 className="text-xl font-semibold">Create your provider identity</h2>
                <form onSubmit={createProvider} className="space-y-3">
                  <label className="block text-sm">Provider type
                    <select style={field} className="mt-1" value={providerType} onChange={(event) => setProviderType(event.target.value as 'individual' | 'business')}>
                      <option value="individual">Individual provider</option>
                      <option value="business">Provider business</option>
                    </select>
                  </label>
                  <label className="block text-sm">Public provider name
                    <input style={field} className="mt-1" value={providerName} onChange={(event) => setProviderName(event.target.value)} minLength={2} maxLength={160} required />
                  </label>
                  <button style={primary} disabled={busy}>Create provider identity</button>
                </form>
              </section>
            ) : (
              <>
                <section style={panel} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">Your provider identity</h2>
                      <p className="text-sm text-zinc-400">Provider access is controlled by active membership, not a storefront administrator account.</p>
                    </div>
                    <select style={field} className="max-w-sm" value={providerId} onChange={(event) => setProviderId(event.target.value)}>
                      {memberships.map((membership) => (
                        <option key={membership.provider_id} value={membership.provider_id}>
                          {membership.display_name} · {membership.provider_type} · {membership.provider_status}
                        </option>
                      ))}
                    </select>
                  </div>
                  {selectedMembership && (
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="rounded-full border border-zinc-700 px-3 py-1">{selectedMembership.member_role}</span>
                      <span className="rounded-full border border-zinc-700 px-3 py-1">Provider: {selectedMembership.provider_status}</span>
                      <span className="rounded-full border border-zinc-700 px-3 py-1">Profile: {selectedMembership.profile_status || 'draft'}</span>
                    </div>
                  )}
                  <form onSubmit={saveProfile} className="flex flex-wrap gap-2">
                    <input style={field} className="min-w-[220px] flex-1" aria-label="Provider display name" value={providerName || selectedMembership?.display_name || ''} onChange={(event) => setProviderName(event.target.value)} placeholder="Provider display name" />
                    <textarea style={field} className="min-w-[220px] flex-1" aria-label="Provider description" value={providerDescription} onChange={(event) => setProviderDescription(event.target.value)} placeholder="Describe your provider services" maxLength={10000} />
                    <button style={secondary} disabled={busy || !canManageProvider}>Save name</button>
                    <button type="button" style={primary} disabled={busy || !canManageProvider} onClick={() => void submitProfile()}>Submit profile for review</button>
                  </form>
                </section>

                {canManageProvider && <section style={panel} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">Commission balance and statements</h2>
                      <p className="text-sm text-zinc-400">This balance funds Simatu's booking commission only. Customer service payments remain directly between you and the customer.</p>
                    </div>
                    <span className={commissionAccount?.is_reconciled ? 'text-xs text-lime-200' : 'text-xs text-rose-300'}>
                      {commissionAccount?.is_reconciled ? 'Ledger reconciled' : 'Reconciliation requires review'}
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-lg bg-[#111216] p-3"><p className="text-xs text-zinc-400">Available</p><p className="mt-1 text-lg font-semibold">{money(commissionAccount?.available_minor)}</p></div>
                    <div className="rounded-lg bg-[#111216] p-3"><p className="text-xs text-zinc-400">Held for bookings</p><p className="mt-1 text-lg font-semibold">{money(commissionAccount?.held_minor)}</p></div>
                    <div className="rounded-lg bg-[#111216] p-3"><p className="text-xs text-zinc-400">Commission captured</p><p className="mt-1 text-lg font-semibold">{money(commissionAccount?.captured_minor)}</p></div>
                  </div>
                  {!commissionAccount?.topups_enabled && <p className="text-xs text-amber-300">Provider top-ups are not enabled. Funding will remain unavailable until the required South African legal/accounting review and separate owner approval are complete.</p>}
                  <div className="space-y-2">
                    <h3 className="font-medium">Monthly statements</h3>
                    {!commissionStatements.length ? <p className="text-sm text-zinc-500">No issued statements yet.</p> : commissionStatements.map((statement) => (
                      <button key={statement.id} type="button" onClick={() => void openCommissionStatement(statement.id)}
                        className="flex w-full flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-700 bg-[#111216] p-3 text-left">
                        <span><span className="block text-sm font-medium">{new Intl.DateTimeFormat('en-ZA',{month:'long',year:'numeric',timeZone:'Africa/Johannesburg'}).format(new Date(statement.period_start))} · v{statement.version}</span><span className="text-xs text-zinc-400">{statement.booking_count} bookings · Gross {money(statement.gross_service_value_minor)}</span></span>
                        <span className="text-sm">Captured {money(statement.commission_captured_minor)}</span>
                      </button>
                    ))}
                  </div>
                  {selectedCommissionStatement && (
                    <div className="space-y-2 rounded-lg border border-zinc-700 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-medium">Statement details · v{selectedCommissionStatement.version}</h3><div className="flex gap-2"><button type="button" style={secondary} onClick={downloadCommissionStatementCsv}>Download CSV</button><button type="button" style={secondary} onClick={() => setSelectedCommissionStatement(null)}>Close</button></div></div>
                      <p className="text-xs text-zinc-500">Journal snapshot cut-off: {new Intl.DateTimeFormat('en-ZA',{dateStyle:'medium',timeStyle:'short',timeZone:'Africa/Johannesburg'}).format(new Date(selectedCommissionStatement.journal_cutoff_at))}</p>
                      <div className="grid grid-cols-2 gap-2 text-sm text-zinc-300">
                        <span>Opening available: {money(selectedCommissionStatement.opening_available_minor)}</span>
                        <span>Closing available: {money(selectedCommissionStatement.closing_available_minor)}</span>
                        <span>Opening held: {money(selectedCommissionStatement.opening_held_minor)}</span>
                        <span>Held at close: {money(selectedCommissionStatement.closing_held_minor)}</span>
                        <span>Captured this month: {money(selectedCommissionStatement.commission_captured_minor)}</span>
                        <span>Holds created: {money(selectedCommissionStatement.commission_held_minor)}</span>
                        <span>Released: {money(selectedCommissionStatement.commission_released_minor)}</span>
                        <span>Verified top-ups: {money(selectedCommissionStatement.verified_topups_minor)}</span>
                      </div>
                      {!!Object.keys(selectedCommissionStatement.high_level_allocations || {}).length && (
                        <div className="space-y-1 border-t border-zinc-800 pt-2">
                          <p className="text-xs font-medium text-zinc-300">High-level commission allocations</p>
                          {Object.entries(selectedCommissionStatement.high_level_allocations).map(([category,amount]) => (
                            <div key={category} className="flex justify-between gap-3 text-xs text-zinc-400">
                              <span>{category.replace(/_/g,' ')}</span><span>{money(amount)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {commissionStatementLines.map((line,index) => <div key={index} className="flex justify-between gap-3 border-t border-zinc-800 pt-2 text-xs"><span>{line.line_type === 'booking_commission' ? 'Booking ' + String(line.details.booking_number || line.source_id || '') + ' · ' : ''}{line.description}</span><span>{money(line.amount_minor)}</span></div>)}
                    </div>
                  )}
                </section>}

                <div className="grid gap-6 lg:grid-cols-2">
                  <section style={panel} className="space-y-4">
                    <h2 className="text-lg font-semibold">Service categories</h2>
                    <form onSubmit={applyCategory} className="flex flex-wrap gap-2">
                      <select style={field} className="min-w-[220px] flex-1" value={categorySlug} onChange={(event) => setCategorySlug(event.target.value)}>
                        {DISCOVERY_MARKETS.map((item) => <option key={item.id} value={item.id}>{item.category}</option>)}
                      </select>
                      <button style={primary} disabled={busy || !canManageProvider}>Apply for category</button>
                    </form>
                    <div className="space-y-2">
                      {categories.map((category) => (
                        <div key={category.category_slug} className="flex justify-between gap-3 rounded-lg bg-[#111216] p-3 text-sm">
                          <span>{category.name}</span><span className="text-zinc-400">{category.participation_status.replace('_', ' ')}</span>
                        </div>
                      ))}
                      {!categories.length && <p className="text-sm text-zinc-500">No category applications yet.</p>}
                    </div>
                  </section>

                  <section style={panel} className="space-y-4">
                    <h2 className="text-lg font-semibold">Create a draft service</h2>
                    <form onSubmit={createService} className="space-y-3">
                      <label className="block text-sm">Category
                        <select style={field} className="mt-1" value={categorySlug} onChange={(event) => {
                          setCategorySlug(event.target.value);
                          setSubcategorySlug(getSubcategories(event.target.value)[0]?.id || '');
                        }}>
                          {DISCOVERY_MARKETS.map((item) => <option key={item.id} value={item.id}>{item.category}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm">Subcategory
                        <select style={field} className="mt-1" value={subcategorySlug} onChange={(event) => setSubcategorySlug(event.target.value)}>
                          <option value="">General service</option>
                          {subcategories.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm">Service name
                        <input style={field} className="mt-1" value={serviceName} onChange={(event) => setServiceName(event.target.value)} required minLength={2} maxLength={160} />
                      </label>
                      <label className="block text-sm">Description
                        <textarea style={field} className="mt-1 min-h-20" value={serviceDescription} onChange={(event) => setServiceDescription(event.target.value)} maxLength={10000} />
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block text-sm">Delivery
                          <select style={field} className="mt-1" value={deliveryMode} onChange={(event) => setDeliveryMode(event.target.value)}>
                            <option value="at_provider">At provider</option><option value="at_customer">At customer</option>
                            <option value="remote">Remote</option><option value="venue">At venue</option><option value="hybrid">Hybrid</option>
                          </select>
                        </label>
                        <label className="block text-sm">Duration (minutes)
                          <input style={field} className="mt-1" type="number" min="1" max="10080" value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)} />
                        </label>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <label className="block text-sm">Price type
                          <select style={field} className="mt-1" value={priceType} onChange={(event) => setPriceType(event.target.value)}>
                            <option value="fixed">Fixed</option><option value="starting_at">Starting at</option>
                            <option value="hourly">Hourly</option><option value="package">Package</option>
                            <option value="quote_required">Quote required</option><option value="free">Free</option>
                          </select>
                        </label>
                        {priceType !== 'quote_required' && (
                          <label className="block text-sm">Price (ZAR)
                            <input style={field} className="mt-1" type="number" min="0" step="0.01" value={priceAmount} onChange={(event) => setPriceAmount(event.target.value)} required />
                          </label>
                        )}
                      </div>
                      <label className="flex items-center gap-2 text-sm text-zinc-300">
                        <input type="checkbox" checked={negotiationEnabled} onChange={(event) => setNegotiationEnabled(event.target.checked)} />
                        Enable negotiation if this category permits it
                      </label>
                      {negotiationEnabled && <div className="grid grid-cols-2 gap-3">
                        <label className="block text-sm">Private minimum offer (ZAR)
                          <input style={field} className="mt-1" type="number" min="0" step="0.01" value={minimumOffer} onChange={(event) => setMinimumOffer(event.target.value)} />
                        </label>
                        <label className="block text-sm">Private maximum offer (ZAR)
                          <input style={field} className="mt-1" type="number" min="0" step="0.01" value={maximumOffer} onChange={(event) => setMaximumOffer(event.target.value)} />
                        </label>
                      </div>}
                      <button style={primary} disabled={busy || !canManageOperations}>Create draft service</button>
                    </form>
                  </section>
                </div>


                <section style={panel} className="space-y-4">
                  <h2 className="text-lg font-semibold">Provider locations and service coverage</h2>
                  <p className="text-sm text-zinc-400">Street addresses and coordinates remain private. Use a location for at-provider services, or define locality coverage for home visits.</p>
                  <form onSubmit={saveLocation} className="grid gap-3 md:grid-cols-2">
                    <input style={field} value={locationName} onChange={(event) => setLocationName(event.target.value)} placeholder="Location name" required maxLength={120} />
                    <input style={field} value={locationAddress} onChange={(event) => setLocationAddress(event.target.value)} placeholder="Private street address" maxLength={240} />
                    <input style={field} value={locationLocality} onChange={(event) => setLocationLocality(event.target.value)} placeholder="Locality / suburb" required maxLength={120} />
                    <input style={field} value={locationArea} onChange={(event) => setLocationArea(event.target.value)} placeholder="City / administrative area" maxLength={120} />
                    <input style={field} value={locationPostal} onChange={(event) => setLocationPostal(event.target.value)} placeholder="Postal code" maxLength={20} />
                    <div className="flex items-center gap-2">
                      <button type="button" style={secondary} onClick={useProviderLocation}>Use approximate coordinates</button>
                      <span className="text-xs text-zinc-500">{locationCoordinates ? 'Coordinates ready' : 'Optional'}</span>
                    </div>
                    <button style={primary} disabled={busy || !canManageOperations}>Save private location</button>
                  </form>
                  <div className="space-y-2">
                    {locations.map((location) => <div key={location.id} className="flex flex-wrap justify-between gap-2 rounded-lg bg-[#111216] p-3 text-sm">
                      <span>{location.name} · {location.locality}, {location.country_code}</span>
                      <span className="text-xs text-zinc-500">{location.has_coordinates ? 'Coordinates configured' : 'Locality only'} · {location.public_address ? 'Public address' : 'Private address'}</span>
                    </div>)}
                  </div>
                  <form onSubmit={saveCoverage} className="grid gap-3 md:grid-cols-3">
                    <select style={field} value={availabilityServiceId} onChange={(event) => setAvailabilityServiceId(event.target.value)} required>
                      <option value="">Select service</option>
                      {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                    </select>
                    <select style={field} value={coverageType} onChange={(event) => setCoverageType(event.target.value)}>
                      <option value="locality">Home visit · locality</option>
                      <option value="administrative_area">Home visit · city / area</option>
                      <option value="postal_code">Home visit · postal code</option>
                      <option value="country">Remote / country-wide</option>
                      <option value="location">At provider · saved location</option>
                    </select>
                    {coverageType === 'location' ? (
                      <select style={field} value={coverageLocationId} onChange={(event) => setCoverageLocationId(event.target.value)} required>
                        <option value="">Select private location</option>
                        {locations.map((location) => <option key={location.id} value={location.id}>{location.name} · {location.locality}</option>)}
                      </select>
                    ) : coverageType === 'locality' ? (
                      <input style={field} value={coverageLocality} onChange={(event) => setCoverageLocality(event.target.value)} placeholder="Coverage locality" required />
                    ) : coverageType === 'administrative_area' ? (
                      <input style={field} value={coverageArea} onChange={(event) => setCoverageArea(event.target.value)} placeholder="Coverage city / area" required />
                    ) : coverageType === 'postal_code' ? (
                      <input style={field} value={coveragePostal} onChange={(event) => setCoveragePostal(event.target.value)} placeholder="Coverage postal code" required />
                    ) : <span className="text-xs text-zinc-500">All South African areas</span>}
                    <button style={primary} disabled={busy || !canManageOperations}>Save service coverage</button>
                  </form>
                </section>

                <section style={panel} className="space-y-4">
                  <h2 className="text-lg font-semibold">Weekly availability</h2>
                  <form onSubmit={saveAvailability} className="grid gap-3 sm:grid-cols-5">
                    <select style={field} value={availabilityServiceId} onChange={(event) => setAvailabilityServiceId(event.target.value)} required>
                      <option value="">Select service</option>
                      {services.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}
                    </select>
                    <select style={field} value={weekday} onChange={(event) => setWeekday(event.target.value)}>
                      {['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((day, index) => <option key={day} value={index}>{day}</option>)}
                    </select>
                    <input style={field} type="time" value={startLocalTime} onChange={(event) => setStartLocalTime(event.target.value)} required />
                    <input style={field} type="time" value={endLocalTime} onChange={(event) => setEndLocalTime(event.target.value)} required />
                    <button style={primary} disabled={busy || !canOperate}>Save availability</button>
                  </form>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {services.map((service) => (
                      <p key={service.id} className="rounded-lg bg-[#111216] p-3 text-sm">
                        {service.name} · {service.has_availability ? 'Schedule configured' : 'No schedule'}
                      </p>
                    ))}
                  </div>
                </section>

                <section style={panel} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="text-lg font-semibold">Matching service requests</h2>
                    <button type="button" style={secondary} onClick={() => void refreshProvider()} disabled={busy}>Refresh</button>
                  </div>
                  {!requests.length ? <p className="text-sm text-zinc-500">No eligible requests are currently available. Only approved providers with published services and verified availability receive requests.</p> : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {requests.map((item) => (
                        <article key={item.request_id} className="rounded-xl border border-zinc-700 bg-[#111216] p-4">
                          <div className="flex justify-between gap-2">
                            <h3 className="font-semibold">{item.service_name}</h3>
                            <span className="text-xs text-zinc-400">{item.distance_km == null ? 'Distance unavailable' : item.distance_km + ' km'}</span>
                          </div>
                          <p className="mt-1 text-sm text-zinc-400">{item.category_name}{item.subcategory_name ? ' · ' + item.subcategory_name : ''}</p>
                          <p className="mt-3 text-sm">{item.locality}{item.administrative_area ? ', ' + item.administrative_area : ''}</p>
                          <p className="mt-1 text-sm text-zinc-300">{displayTime(item.requested_starts_at, item.timezone)} – {displayTime(item.requested_ends_at, item.timezone)}</p>
                          {item.public_notes && <p className="mt-2 text-sm text-zinc-400">{item.public_notes}</p>}
                          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400">
                            <span>Price: {money(item.service_amount_minor)}</span><span>Public budget: {money(item.public_budget_minor)}</span>
                            <span>Platform commission: {money(item.estimated_commission_minor)}</span><span>Your net: {money(item.estimated_provider_net_minor)}</span>
                            <span>Available commission balance: {money(item.commission_available_minor)}</span>
                            <span>Top-up required: {item.commission_topup_required_minor == null ? 'Policy approval pending' : money(item.commission_topup_required_minor)}</span>
                          </div>
                          {item.commission_topup_required_minor != null && item.commission_topup_required_minor > 0 && <p className="mt-2 text-xs text-amber-300">Insufficient commission balance. This booking cannot be accepted until the exact shortfall is funded. Live top-ups are not enabled yet.</p>}
                          {!item.commission_policy_id && <p className="mt-2 text-xs text-amber-300">Commission terms are awaiting approval. Booking acceptance is paused.</p>}
                          <p className="mt-2 text-xs text-zinc-500">Expires {displayTime(item.expires_at, item.timezone)}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button style={primary} disabled={busy || !canOperate || selectedMembership?.provider_status !== 'approved' || !item.commission_policy_id || item.commission_topup_required_minor == null || item.commission_topup_required_minor > 0} onClick={() => void requestAction(item, 'accept_request')}>Accept</button>
                            <button style={secondary} disabled={busy || !canOperate} onClick={() => void requestAction(item, 'decline_request')}>Decline</button>
                          </div>
                          {item.customer_counter_offer_id && (
                            <button style={primary} className="mt-3" disabled={busy || !canOperate || !item.commission_policy_id || item.commission_topup_required_minor == null || item.commission_topup_required_minor > 0} onClick={() => void api('/api/provider-bookings', {
                              method: 'PATCH', body: JSON.stringify({ action: 'accept_offer', providerId, requestId: item.request_id, offerId: item.customer_counter_offer_id }),
                              headers: { 'Idempotency-Key': crypto.randomUUID() },
                            }).then(() => { setNotice('Customer counter-offer accepted.'); void refreshProvider(); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Offer acceptance failed.'))}>Accept customer counter-offer · {money(item.customer_counter_offer_minor)}</button>
                          )}
                          {item.negotiation_enabled && (
                            <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void requestAction(item, 'propose_price'); }}>
                              <input style={field} type="number" min="0" step="0.01" placeholder="Offer (ZAR)" value={proposalAmounts[item.request_id] || ''} onChange={(event) => setProposalAmounts((current) => ({ ...current, [item.request_id]: event.target.value }))} />
                              <button style={secondary} disabled={busy || !canOperate || !proposalAmounts[item.request_id]}>Propose</button>
                            </form>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>


                <section style={panel} className="space-y-4">
                  <h2 className="text-lg font-semibold">Separate service waitlist</h2>
                  <p className="text-sm text-zinc-400">These requests are not bookings. Invite a customer only when the requested slot becomes available.</p>
                  {!waitlist.length ? <p className="text-sm text-zinc-500">No waiting requests for your services.</p> : (
                    <div className="grid gap-3 md:grid-cols-2">
                      {waitlist.map((item) => (
                        <article key={item.waitlist_id} className="rounded-xl border border-zinc-700 bg-[#111216] p-4">
                          <h3 className="font-semibold">{item.service_name}</h3>
                          <p className="mt-1 text-sm text-zinc-400">{item.category_name}{item.subcategory_name ? ' · ' + item.subcategory_name : ''}</p>
                          <p className="mt-2 text-sm">{item.locality}{item.administrative_area ? ', ' + item.administrative_area : ''}</p>
                          <p className="text-sm text-zinc-400">{displayTime(item.requested_starts_at, item.timezone)}</p>
                          <p className="mt-1 text-xs text-zinc-500">Expires {displayTime(item.expires_at, item.timezone)}</p>
                          <button className="mt-3" style={primary} disabled={busy || !canOperate || selectedMembership?.provider_status !== 'approved'} onClick={() => void api('/api/provider-bookings', {
                            method: 'PATCH', headers: { 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ action: 'claim_waitlist', providerId, waitlistId: item.waitlist_id }),
                          }).then(() => { setNotice('The customer has been invited. Review the request in your matching feed.'); void refreshProvider(); }).catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to invite from waitlist.'))}>Invite when available</button>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section style={panel} className="space-y-4">
                  <h2 className="text-lg font-semibold">Service bookings</h2>
                  {!bookings.length ? <p className="text-sm text-zinc-500">No live bookings yet.</p> : (
                    <div className="space-y-3">
                      {bookings.map((booking) => (
                        <article key={booking.id} className="rounded-xl border border-zinc-700 bg-[#111216] p-4">
                          <div className="flex flex-wrap justify-between gap-2">
                            <div><h3 className="font-semibold">{booking.service_name}</h3><p className="text-xs text-zinc-500">{booking.booking_number}</p></div>
                            <span className="text-sm capitalize text-lime-200">{booking.status.replace('_', ' ')}</span>
                          </div>
                          <p className="mt-2 text-sm">{booking.customer_name} · {money(booking.amount_minor)}</p>
                          <p className="text-sm text-zinc-400">{displayTime(booking.starts_at, booking.timezone)} – {displayTime(booking.ends_at, booking.timezone)}</p>
                          <div className="mt-3 flex flex-wrap gap-2">
                            {booking.status === 'confirmed' && <button style={secondary} disabled={!canOperate || busy} onClick={() => void bookingAction(booking, 'start_booking')}>Start</button>}
                            {booking.status === 'in_progress' && <button style={primary} disabled={!canOperate || busy} onClick={() => void bookingAction(booking, 'complete_booking')}>Complete</button>}
                            {['confirmed','in_progress'].includes(booking.status) && <button style={secondary} disabled={!canOperate || busy} onClick={() => void bookingAction(booking, 'cancel_booking')}>Cancel</button>}
                            {booking.status === 'confirmed' && <button style={secondary} disabled={!canOperate || busy} onClick={() => void bookingAction(booking, 'mark_no_show')}>No-show</button>}
                            {booking.status === 'confirmed' && <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void rescheduleBooking(booking); }}>
                              <input style={field} type="datetime-local" value={rescheduleValues[booking.id] || ''} onChange={(event) => setRescheduleValues((current) => ({ ...current, [booking.id]: event.target.value }))} aria-label="New booking date and time" />
                              <button style={secondary} disabled={busy || !canOperate || !rescheduleValues[booking.id]}>Reschedule</button>
                            </form>}
                            {['confirmed','in_progress','completed','no_show'].includes(booking.status) && <button style={secondary} disabled={!canOperate || busy} onClick={() => void bookingAction(booking, 'dispute_booking')}>Dispute</button>}
                            {booking.request_id && <button style={secondary} disabled={!canOperate || busy} onClick={() => void showPrivateDetails(booking)}>Released customer details</button>}
                          </div>
                          {released[booking.id] && (
                            <div className="mt-3 rounded-lg border border-lime-900 bg-lime-950/20 p-3 text-sm">
                              <p className="font-semibold">Customer details released with consent</p>
                              <p>{released[booking.id].contact_name}</p>
                              {released[booking.id].contact_phone && <p>{released[booking.id].contact_phone}</p>}
                              {released[booking.id].contact_email && <p>{released[booking.id].contact_email}</p>}
                              {released[booking.id].exact_address_line_1 && <p>{released[booking.id].exact_address_line_1} {released[booking.id].exact_address_line_2 || ''}</p>}
                            </div>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        )}
      </div>
    </main>
  );
}
