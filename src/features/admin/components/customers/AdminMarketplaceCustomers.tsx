import { useCallback, useEffect, useMemo, useState } from 'react';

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

export default function AdminMarketplaceCustomers({ accessToken }: Props) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [showTest, setShowTest] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/marketplace-customers', {
        headers: { Authorization: 'Bearer ' + accessToken },
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Unable to load customers.');
      setCustomers(Array.isArray(payload.customers) ? payload.customers : []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load customers.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => customers.filter((customer) => {
    if (!showTest && customer.is_test_data) return false;
    const term = search.trim().toLowerCase();
    return !term || [customer.display_name, customer.email, customer.phone || '']
      .some((value) => value.toLowerCase().includes(term));
  }), [customers, search, showTest]);

  const testCount = customers.filter((customer) => customer.is_test_data).length;
  const liveCount = customers.length - testCount;
  const formatZar = (value: number | string) => new Intl.NumberFormat('en-ZA', { style: 'currency', currency: 'ZAR' }).format(Number(value || 0));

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

      <div className="mb-5 grid grid-cols-2 gap-3">
        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
          <p className="text-xs opacity-60">Live customer accounts</p><p className="mt-1 text-2xl font-semibold">{liveCount}</p>
        </div>
        <div className="rounded-xl border p-4" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
          <p className="text-xs opacity-60">Synthetic test identities</p><p className="mt-1 text-2xl font-semibold">{testCount}</p>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input aria-label="Search customers" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={showTest} onChange={(event) => setShowTest(event.target.checked)} /> Include test identities</label>
      </div>

      {error && <p role="alert" className="mb-4 rounded-xl border p-3 text-sm" style={{ borderColor: '#b45309' }}>{error}</p>}
      {loading ? <p className="py-10 text-center text-sm opacity-60">Loading customers…</p>
        : visible.length === 0 ? <div className="rounded-xl border border-dashed p-8 text-center text-sm opacity-60" style={{ borderColor: 'var(--admin-border-subtle)' }}>No customers match this view.</div>
          : <div className="overflow-hidden rounded-xl border" style={{ borderColor: 'var(--admin-border-subtle)', background: 'var(--admin-surface)' }}>
            <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.5fr)_100px_140px] gap-3 border-b px-4 py-3 text-xs font-semibold uppercase tracking-wide opacity-60 sm:grid" style={{ borderColor: 'var(--admin-border-subtle)' }}>
              <span>Customer</span><span>Email</span><span>Orders</span><span>Bookings</span><span>Lifetime spend</span><span>Account type</span>
            </div>
            {visible.map((customer) => (
              <article key={customer.customer_id} className="grid gap-2 border-b px-4 py-3 last:border-0 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_65px_75px_125px_120px] sm:items-center" style={{ borderColor: 'var(--admin-border-subtle)' }}>
                <div><p className="font-medium">{customer.display_name}</p><p className="text-xs opacity-60">{customer.phone || 'No phone recorded'}</p></div>
                <p className="break-all text-sm opacity-75">{customer.email}</p>
                <p className="text-sm">{customer.order_count} orders</p>
                <p className="text-sm">{customer.booking_count} bookings</p>
                <p className="text-sm font-medium">{formatZar(customer.lifetime_value)}</p>
                <span className="w-fit rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-wide" style={{ borderColor: 'var(--admin-border-subtle)' }}>{customer.is_test_data ? 'Test data' : 'Live account'}</span>
              </article>
            ))}
          </div>}
    </section>
  );
}
