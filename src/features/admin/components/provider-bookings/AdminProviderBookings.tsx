import { useCallback, useEffect, useMemo, useState } from 'react';

type Booking = {
  id: string;
  booking_number: string;
  store_id: string;
  service_name: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  starts_at: string;
  ends_at: string;
  timezone: string;
  status: 'requested' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'declined' | 'no_show';
  amount_minor: number | null;
  currency_code: string;
  is_test_data: boolean;
};

type Props = { accessToken: string; adminRole?: string };

const nextStatuses: Record<Booking['status'], Booking['status'][]> = {
  requested: ['confirmed', 'declined', 'cancelled'],
  confirmed: ['in_progress', 'cancelled', 'no_show'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  declined: [],
  no_show: [],
};

const money = (minor: number | null, currency: string) => minor == null
  ? 'Quote pending'
  : new Intl.NumberFormat('en-ZA', { style: 'currency', currency }).format(minor / 100);

export default function AdminProviderBookings({ accessToken, adminRole }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [savingId, setSavingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/provider-bookings', {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to load service bookings.');
      setBookings(Array.isArray(payload.bookings) ? payload.bookings : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load service bookings.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    total: bookings.length,
    requested: bookings.filter((item) => item.status === 'requested').length,
    confirmed: bookings.filter((item) => item.status === 'confirmed').length,
    active: bookings.filter((item) => item.status === 'in_progress').length,
  }), [bookings]);

  const visible = useMemo(() => filter === 'all'
    ? bookings
    : bookings.filter((item) => item.status === filter), [bookings, filter]);

  async function updateStatus(booking: Booking, status: Booking['status']) {
    setSavingId(booking.id);
    setError('');
    try {
      const response = await fetch('/api/provider-bookings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken },
        body: JSON.stringify({ action: 'update_status', bookingId: booking.id, status }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to update booking.');
      setBookings((current) => current.map((item) => item.id === booking.id
        ? { ...item, status: payload.booking.status }
        : item));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to update booking.');
    } finally {
      setSavingId('');
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5" aria-label="Service bookings">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-60">Provider operations</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Service bookings</h1>
          <p className="mt-2 text-sm opacity-70">Manage appointment requests and service delivery. Test records are visibly labelled.</p>
        </div>
        <button type="button" onClick={() => void load()} className="rounded-xl border px-4 py-2 text-sm font-medium" style={{ borderColor: 'var(--admin-border-subtle)' }}>Refresh</button>
      </header>

      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {Object.entries(counts).map(([label, value]) => (
          <div key={label} className="rounded-xl border p-3" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
            <p className="text-xs capitalize opacity-60">{label}</p><p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="text-sm font-medium" htmlFor="booking-status-filter">Status</label>
        <select id="booking-status-filter" value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
          <option value="all">All bookings</option>
          {Object.keys(nextStatuses).map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border p-3 text-sm" style={{ borderColor: '#b45309' }}>{error}</p>}
      {loading ? <p className="py-10 text-center text-sm opacity-60">Loading bookings…</p>
        : visible.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm opacity-60" style={{ borderColor: 'var(--admin-border-subtle)' }}>No bookings in this view.</div>
          : <div className="space-y-3">
            {visible.map((booking) => (
              <article key={booking.id} className="rounded-xl border p-4" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-semibold">{booking.service_name}</h2>
                      {booking.is_test_data && <span className="rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide">Test data</span>}
                    </div>
                    <p className="mt-1 text-xs opacity-60">{booking.booking_number}</p>
                    <p className="mt-3 text-sm font-medium">{booking.customer_name}</p>
                    <p className="text-sm opacity-70">{booking.customer_email || 'No email'}{booking.customer_phone ? ' · ' + booking.customer_phone : ''}</p>
                  </div>
                  <div className="text-right">
                    <span className="inline-flex rounded-full border px-2.5 py-1 text-xs capitalize" style={{ borderColor: 'var(--admin-border-subtle)' }}>{booking.status.replace('_', ' ')}</span>
                    <p className="mt-2 text-sm font-semibold">{money(booking.amount_minor, booking.currency_code)}</p>
                  </div>
                </div>
                <div className="mt-3 border-t pt-3 text-sm opacity-70" style={{ borderColor: 'var(--admin-border-subtle)' }}>
                  {new Date(booking.starts_at).toLocaleString('en-ZA', { dateStyle: 'medium', timeStyle: 'short' })} – {new Date(booking.ends_at).toLocaleTimeString('en-ZA', { hour: '2-digit', minute: '2-digit' })}
                </div>
                {adminRole === 'store_admin' && nextStatuses[booking.status].length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {nextStatuses[booking.status].map((status) => (
                      <button key={status} type="button" disabled={savingId === booking.id} onClick={() => void updateStatus(booking, status)} className="rounded-lg border px-3 py-2 text-xs font-semibold capitalize disabled:opacity-50" style={{ borderColor: 'var(--admin-border-subtle)' }}>
                        {savingId === booking.id ? 'Saving…' : status.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>}
    </section>
  );
}
