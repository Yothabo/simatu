import { useCallback, useEffect, useMemo, useState } from 'react';

type BookingStatus = 'requested' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'declined' | 'no_show';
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
  status: BookingStatus;
  allowed_next_statuses: BookingStatus[];
  amount_minor: number | null;
  currency_code: string;
  is_test_data: boolean;
};
type Props = { accessToken: string; adminRole?: string };
type Pagination = { page: number; limit: number; total: number; totalPages: number };

const money = (minor: number | null, currency: string) => minor == null
  ? 'Quote pending'
  : new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(minor / 100);

export default function AdminProviderBookings({ accessToken, adminRole }: Props) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [statuses, setStatuses] = useState<BookingStatus[]>([]);
  const [savingId, setSavingId] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ page: String(page), limit: '25', status: filter, search });
      const response = await fetch('/api/provider-bookings?' + params.toString(), {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to load service bookings.');
      setBookings(Array.isArray(payload.bookings) ? payload.bookings : []);
      setPagination(payload.pagination || { page, limit: 25, total: 0, totalPages: 0 });
      setStatuses(Array.isArray(payload.statuses) ? payload.statuses : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load service bookings.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, filter, page, search]);

  useEffect(() => { void load(); }, [load]);

  const counts = useMemo(() => ({
    total: pagination.total,
    requested: bookings.filter((item) => item.status === 'requested').length,
    confirmed: bookings.filter((item) => item.status === 'confirmed').length,
    active: bookings.filter((item) => item.status === 'in_progress').length,
  }), [bookings, pagination.total]);

  async function updateStatus(booking: Booking, status: BookingStatus) {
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
        ? { ...item, status: payload.booking.status, allowed_next_statuses: payload.allowed_next_statuses || [] }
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
            <p className="text-xs capitalize opacity-60">{label}{label !== 'total' ? ' on this page' : ''}</p><p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input aria-label="Search bookings" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search booking, customer or service" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }} />
        <label className="text-sm font-medium" htmlFor="booking-status-filter">Status</label>
        <select id="booking-status-filter" value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }} className="rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
          <option value="all">All bookings</option>
          {statuses.map((status) => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}
        </select>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border p-3 text-sm" style={{ borderColor: '#b45309' }}>{error}</p>}
      {loading ? <p className="py-10 text-center text-sm opacity-60">Loading bookings…</p>
        : bookings.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm opacity-60" style={{ borderColor: 'var(--admin-border-subtle)' }}>No bookings in this view.</div>
          : <div className="space-y-3">
            {bookings.map((booking) => (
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
                  {new Date(booking.starts_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', timeZone: booking.timezone })} – {new Date(booking.ends_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: booking.timezone })}
                </div>
                {adminRole === 'store_admin' && booking.allowed_next_statuses.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {booking.allowed_next_statuses.map((status) => (
                      <button key={status} type="button" disabled={savingId === booking.id} onClick={() => void updateStatus(booking, status)} className="rounded-lg border px-3 py-2 text-xs font-semibold capitalize disabled:opacity-50" style={{ borderColor: 'var(--admin-border-subtle)' }}>
                        {savingId === booking.id ? 'Saving…' : status.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>}
      {!loading && pagination.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-3 text-sm">
          <span className="opacity-65">Page {pagination.page} of {pagination.totalPages} · {pagination.total} bookings</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border px-3 py-2 disabled:opacity-40" style={{ borderColor: 'var(--admin-border-subtle)' }}>Previous</button>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40" style={{ borderColor: 'var(--admin-border-subtle)' }}>Next</button>
          </div>
        </div>
      )}
    </section>
  );
}
