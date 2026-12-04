import { Pool } from 'pg';
import { marketplaceDbSsl } from './_shared/marketplace-db-ssl.mjs';
import { requireAdmin } from './_shared/auth.mjs';

const pool = new Pool({
  connectionString: process.env.SUPABASE_DB_URL,
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

const statuses = ['pending', 'confirmed', 'delivered', 'cancelled'];
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store', ...headers } });
}

function error(message, status = 400, headers = {}) {
  return json({ error: message }, status, headers);
}

async function listOrders(admin, requestId, flowId) {
  const ordersQueryStartedAt = Date.now();
  const result = await pool.query(
    `SELECT id, order_number, customer_name, customer_phone,
            subtotal, status, storefront, checkout_group_id, created_at, updated_at
     FROM public.orders
     WHERE archived_at IS NULL
       AND ($1::text IS NULL OR storefront = $1)
     ORDER BY created_at DESC`,
    [admin.role === 'store_admin' ? admin.store_slug : null]
  );
  console.info('[admin-data-timing]', JSON.stringify({
    requestId,
    flowId,
    endpoint: 'orders',
    stage: 'orders_select',
    durationMs: Date.now() - ordersQueryStartedAt,
    rowCount: result.rowCount,
  }));

  if (!result.rowCount) return json({ orders: [] }, 200, { 'x-request-id': requestId });

  const ids = result.rows.map((order) => order.id);
  const itemsQueryStartedAt = Date.now();
  const itemResult = await pool.query(
    `SELECT order_id, product_id, product_name, unit_price, quantity
     FROM public.order_items
     WHERE order_id = ANY($1::uuid[])
     ORDER BY created_at ASC`,
    [ids]
  );
  console.info('[admin-data-timing]', JSON.stringify({
    requestId,
    flowId,
    endpoint: 'orders',
    stage: 'order_items_select',
    durationMs: Date.now() - itemsQueryStartedAt,
    orderCount: result.rowCount,
    itemRowCount: itemResult.rowCount,
  }));

  const itemsByOrder = new Map();

  for (const item of itemResult.rows) {
    const items = itemsByOrder.get(item.order_id) || [];
    items.push({
      product_id: item.product_id,
      name: item.product_name,
      price: Number(item.unit_price),
      qty: item.quantity,
    });
    itemsByOrder.set(item.order_id, items);
  }

  return json({
    orders: result.rows.map((order) => ({
      ...order,
      subtotal: Number(order.subtotal),
      items: itemsByOrder.get(order.id) || [],
    })),
  }, 200, { 'x-request-id': requestId });
}

export default async (request) => {
  const requestId = request.headers.get('x-request-id') || globalThis.crypto.randomUUID();
  const flowId = request.headers.get('x-admin-flow-id') || null;
  const requestStartedAt = Date.now();

  try {
    if (!process.env.SUPABASE_DB_URL) {
      return error('Order service is not configured.', 500);
    }

    const url = new URL(request.url);
    const method = request.method.toUpperCase();

    if (method === 'POST') {
      return error(
        'Storefront physical-product checkout is retired. Marketplace products must be ordered through Simatu Marketplace.',
        410
      );
    }

    if (!['GET', 'PATCH', 'DELETE'].includes(method)) {
      return error('Method not allowed.', 405);
    }

    const admin = await requireAdmin(request, pool);
    if (!admin) return error('You are not authorised to manage orders.', 401, { 'x-request-id': requestId });

    if (method === 'GET') {
      const response = await listOrders(admin, requestId, flowId);
      console.info('[orders] request completed', JSON.stringify({
        requestId,
        flowId,
        method,
        status: response.status,
        totalDurationMs: Date.now() - requestStartedAt,
      }));
      return response;
    }

    const body = await request.json();
    const id = String(body.id || url.searchParams.get('id') || '');

    if (!uuidPattern.test(id)) return error('Invalid order ID.');

    if (method === 'PATCH') {
      const status = String(body.status || '');

      if (!statuses.includes(status)) return error('Invalid order status.');

      const client = await pool.connect();
      let result;

      try {
        await client.query('BEGIN');
        await client.query(
          "SELECT set_config('app.actor_email', $1, true)",
          [admin.email || '']
        );

        result = await client.query(
          `UPDATE public.orders
           SET status = $1, updated_at = now()
           WHERE id = $2
             AND archived_at IS NULL
             AND ($3::text IS NULL OR storefront = $3)
             AND (
               status = $1
               OR (status = 'pending' AND $1 IN ('confirmed', 'cancelled'))
               OR (status = 'confirmed' AND $1 IN ('delivered', 'cancelled'))
             )
           RETURNING id, order_number, status`,
          [status, id, admin.role === 'store_admin' ? admin.store_slug : null]
        );

        if (!result.rowCount) {
          await client.query('ROLLBACK');
          return error('Order not found or this status transition is not permitted.', 409);
        }

        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }

      return json({ order: result.rows[0] });
    }

    const client = await pool.connect();
    let result;

    try {
      await client.query('BEGIN');
      await client.query(
        "SELECT set_config('app.actor_email', $1, true)",
        [admin.email || '']
      );

      result = await client.query(
        `UPDATE public.orders
         SET archived_at = now(),
             archived_by_admin_id = $2,
             archived_by_email = $3,
             archive_reason = 'admin_archived',
             updated_at = now()
         WHERE id = $1
           AND archived_at IS NULL
           AND status IN ('delivered', 'cancelled')
           AND ($4::text IS NULL OR storefront = $4)
         RETURNING id, order_number, archived_at`,
        [id, admin.id, admin.email || null, admin.role === 'store_admin' ? admin.store_slug : null]
      );

      if (!result.rowCount) {
        await client.query('ROLLBACK');
        return error('Only delivered or cancelled orders can be archived. The order may also be outside your store scope.', 409);
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return json({ archived: result.rows[0] });
  } catch (err) {
    console.error('Orders function error:', err);
    return error('The order request could not be completed.', 500);
  }
};
