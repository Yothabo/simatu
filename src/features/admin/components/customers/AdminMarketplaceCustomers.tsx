import { useCallback, useEffect, useState } from 'react';

type Customer = {
  customer_id: string;
  display_name: string;
  email: string;
  phone: string | null;
  is_test_data: boolean;
  created_at: string;
  booking_count: number;
  last_booking_at: string | null;
  order_count: number;
  paid_order_count: number;
  lifetime_value: number | string;
  last_order_at: string | null;
};
type Props = { accessToken: string };
type Pagination = { page: number; limit: number; total: number; totalPages: number };

export default function AdminMarketplaceCustomers({ accessToken }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showTest, setShowTest] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState<Pagination>({ page: 1, limit: 25, total: 0, totalPages: 0 });
  const [testFixturesVisible, setTestFixturesVisible] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: '25',
        search,
        includeTest: String(showTest),
      });
      const response = await fetch('/api/marketplace-customers?' + params.toString(), {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to load customers.');
      setCustomers(Array.isArray(payload.customers) ? payload.customers : []);
      setPagination(payload.pagination || { page, limit: 25, total: 0, totalPages: 0 });
      setTestFixturesVisible(payload.testFixturesVisible === true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, page, search, showTest]);

  useEffect(() => { void load(); }, [load]);

  const formatZar = (value: number | string) => new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'ZAR',
  }).format(Number(value || 0));

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pb-28 pt-5" aria-label="Marketplace customers">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] opacity-60">Platform administration</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">Customers</h1>
          <p className="mt-2 text-sm opacity-70">Authenticated customer accounts and isolated Beta test identities are kept distinct.</p>
        </div>
        <button type="button" onClick={() => void load()} className="rounded-xl border px-4 py-2 text-sm font-medium" style={{ borderColor: 'var(--admin-border-subtle)' }}>Refresh</button>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input aria-label="Search customers" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search name, email or phone" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }} />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showTest} onChange={(event) => { setShowTest(event.target.checked); setPage(1); }} />
          Include test identities
        </label>
      </div>
      {testFixturesVisible && <p className="mb-3 text-xs opacity-60">Beta test identities are included in this result.</p>}

      {error && <p role="alert" className="mb-4 rounded-xl border p-3 text-sm" style={{ borderColor: '#b45309' }}>{error}</p>}
      {loading ? <p className="py-10 text-center text-sm opacity-60">Loading customers…</p>
        : customers.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm opacity-60" style={{ borderColor: 'var(--admin-border-subtle)' }}>No customers match this view.</div>
          : <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
            <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_65px_75px_125px_120px] gap-3 border-b px-4 py-3 text-xs font-semibold uppercase tracking-wide opacity-60 sm:grid" style={{ borderColor: 'var(--admin-border-subtle)' }}>
              <span>Customer</span><span>Email</span><span>Orders</span><span>Bookings</span><span>Lifetime spend</span><span>Account type</span>
            </div>
            {customers.map((customer) => (
              <article key={customer.customer_id} className="grid gap-2 border-b px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_65px_75px_125px_120px] sm:items-center" style={{ borderColor: 'var(--admin-border-subtle)' }}>
                <div><p className="font-medium">{customer.display_name}</p><p className="text-xs opacity-60">{customer.phone || 'No phone recorded'}</p></div>
                <p className="break-all text-sm opacity-75">{customer.email}</p>
                <p className="text-sm">{customer.order_count} orders ({customer.paid_order_count} paid)</p>
                <p className="text-sm">{customer.booking_count} bookings</p>
                <p className="text-sm font-medium">{formatZar(customer.lifetime_value)}</p>
                <span className="w-fit rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-wide" style={{ borderColor: 'var(--admin-border-subtle)' }}>{customer.is_test_data ? 'Test data' : 'Live account'}</span>
              </article>
            ))}
          </div>}
      {!loading && pagination.totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-3 text-sm">
          <span className="opacity-65">Page {pagination.page} of {pagination.totalPages} · {pagination.total} customers</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))} className="rounded-lg border px-3 py-2 disabled:opacity-40" style={{ borderColor: 'var(--admin-border-subtle)' }}>Previous</button>
            <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="rounded-lg border px-3 py-2 disabled:opacity-40" style={{ borderColor: 'var(--admin-border-subtle)' }}>Next</button>
          </div>
        </div>
      )}
    </section>
  );
}
