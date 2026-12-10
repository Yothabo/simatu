import { Pool } from 'pg';
import { canViewMarketplaceTestFixtures } from './_shared/marketplace-test-fixtures.mjs';
import { requireAdmin } from './_shared/auth.mjs';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});
const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'private, no-store' },
});

export default async function handler(request) {
  if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[marketplace-customers] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') return json({ error: 'Only platform administrators can access the marketplace customer directory.' }, 403);

  try {
    const result = await pool.query(`
      SELECT customer_id, display_name, email, phone, is_test_data, created_at,
             booking_count, last_booking_at, order_count, paid_order_count,
             lifetime_value, last_order_at
      FROM (
        SELECT tc.id AS customer_id, tc.display_name, tc.email, tc.phone,
               TRUE AS is_test_data, tc.created_at,
               COALESCE(b.booking_count, 0)::integer AS booking_count,
               b.last_booking_at,
               COALESCE(o.order_count, 0)::integer AS order_count,
               COALESCE(o.paid_order_count, 0)::integer AS paid_order_count,
               COALESCE(o.lifetime_value, 0)::numeric(12,2) AS lifetime_value,
               o.last_order_at
        FROM public.marketplace_test_customers tc
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::integer AS booking_count, MAX(starts_at) AS last_booking_at
          FROM public.provider_service_bookings
          WHERE test_customer_id = tc.id
            AND is_test_data IS TRUE
            AND test_batch_id = tc.test_batch_id
        ) b ON TRUE
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::integer AS order_count,
                 COUNT(*) FILTER (WHERE payment_status IN ('paid','refunded'))::integer AS paid_order_count,
                 COALESCE(SUM(subtotal) FILTER (WHERE payment_status IN ('paid','refunded')), 0)::numeric(12,2) AS lifetime_value,
                 MAX(created_at) AS last_order_at
          FROM public.marketplace_orders
          WHERE lower(customer_email) = lower(tc.email)
            AND is_test_data IS TRUE
            AND test_batch_id = tc.test_batch_id
        ) o ON TRUE
        WHERE $1::boolean IS TRUE
        UNION ALL
        SELECT ca.id AS customer_id,
               COALESCE(NULLIF(cp.display_name, ''), au.email) AS display_name,
               au.email, NULL::text AS phone, FALSE AS is_test_data,
               ca.created_at,
               COALESCE(b.booking_count, 0)::integer AS booking_count,
               b.last_booking_at,
               COALESCE(o.order_count, 0)::integer AS order_count,
               COALESCE(o.paid_order_count, 0)::integer AS paid_order_count,
               COALESCE(o.lifetime_value, 0)::numeric(12,2) AS lifetime_value,
               o.last_order_at
        FROM public.customer_accounts ca
        JOIN auth.users au ON au.id = ca.auth_user_id
        LEFT JOIN public.customer_profiles cp ON cp.customer_id = ca.id
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::integer AS booking_count, MAX(starts_at) AS last_booking_at
          FROM public.provider_service_bookings
          WHERE customer_account_id = ca.id AND is_test_data IS FALSE
        ) b ON TRUE
        LEFT JOIN LATERAL (
          SELECT COUNT(*)::integer AS order_count,
                 COUNT(*) FILTER (WHERE payment_status IN ('paid','refunded'))::integer AS paid_order_count,
                 COALESCE(SUM(subtotal) FILTER (WHERE payment_status IN ('paid','refunded')), 0)::numeric(12,2) AS lifetime_value,
                 MAX(created_at) AS last_order_at
          FROM public.marketplace_orders
          WHERE lower(customer_email) = lower(au.email)
            AND is_test_data IS FALSE
        ) o ON TRUE
      ) customers
      ORDER BY is_test_data DESC, created_at DESC, display_name ASC
    `, [canViewMarketplaceTestFixtures()]);
    return json({ customers: result.rows });
  } catch (error) {
    console.error('[marketplace-customers] query failed', error?.code || error?.message);
    return json({ error: 'Unable to load the marketplace customer directory.' }, 500);
  }
}
