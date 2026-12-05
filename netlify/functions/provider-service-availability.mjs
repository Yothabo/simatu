import { Pool } from 'pg';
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
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const exceptionTypes = ['closed', 'extra_hours', 'capacity_override'];

function resolveStore(admin, request) {
  if (admin.role === 'store_admin') return admin.store_id;
  const candidate = new URL(request.url).searchParams.get('storeId') || '';
  return uuidPattern.test(candidate) ? candidate : null;
}
function parseInstant(value) {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
function timeSeconds(value) {
  const [hours, minutes, seconds = '0'] = value.split(':');
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}
function validDate(value) {
  if (value == null) return true;
  if (typeof value !== 'string' || !datePattern.test(value)) return false;
  const date = new Date(value + 'T00:00:00.000Z');
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default async function handler(request) {
  if (!['GET', 'POST', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-service-availability] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (request.method !== 'GET' && admin.role !== 'store_admin') {
    return json({ error: 'Only the assigned provider administrator may change service availability.' }, 403);
  }
  const storeId = resolveStore(admin, request);
  if (!storeId || !uuidPattern.test(storeId)) return json({ error: 'A valid provider store is required.' }, 400);

  const params = new URL(request.url).searchParams;
  const serviceId = params.get('serviceId');
  if (!serviceId || !uuidPattern.test(serviceId)) return json({ error: 'A valid serviceId is required.' }, 400);

  if (request.method === 'GET') {
    try {
      const owned = await pool.query(
        'SELECT 1 FROM public.provider_services WHERE id = $1 AND store_id = $2',
        [serviceId, storeId],
      );
      if (!owned.rowCount) return json({ error: 'Service not found.' }, 404);
      const [rules, exceptions] = await Promise.all([
        pool.query(
          'SELECT id, person_id, resource_id, weekday, start_local_time, end_local_time, timezone, effective_from, effective_until, is_active, created_at, updated_at FROM public.service_availability_rules WHERE service_id = $1 AND store_id = $2 ORDER BY weekday, start_local_time',
          [serviceId, storeId],
        ),
        pool.query(
          'SELECT id, person_id, resource_id, starts_at, ends_at, exception_type, capacity_override, private_reason, is_active, created_at, updated_at FROM public.service_availability_exceptions WHERE service_id = $1 AND store_id = $2 ORDER BY starts_at',
          [serviceId, storeId],
        ),
      ]);
      return json({ rules: rules.rows, exceptions: exceptions.rows });
    } catch (error) {
      console.error('[provider-service-availability] read failed', error?.code || error?.message);
      return json({ error: 'Service availability is temporarily unavailable.' }, 500);
    }
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'A valid availability object is required.' }, 400);

  try {
    if (request.method === 'PATCH') {
      const hasRuleId = typeof body.ruleId === 'string' && uuidPattern.test(body.ruleId);
      const hasExceptionId = typeof body.exceptionId === 'string' && uuidPattern.test(body.exceptionId);
      if (body.isActive !== false || hasRuleId === hasExceptionId) {
        return json({ error: 'Supply exactly one valid ruleId or exceptionId and isActive=false.' }, 400);
      }
      if (hasRuleId) {
        const result = await pool.query(
          'UPDATE public.service_availability_rules SET is_active = FALSE, updated_at = NOW() WHERE id = $1 AND service_id = $2 AND store_id = $3 RETURNING id',
          [body.ruleId, serviceId, storeId],
        );
        if (!result.rowCount) return json({ error: 'Availability rule not found.' }, 404);
        return json({ deactivatedRule: result.rows[0].id });
      }
      const result = await pool.query(
        'UPDATE public.service_availability_exceptions SET is_active = FALSE, updated_at = NOW() WHERE id = $1 AND service_id = $2 AND store_id = $3 RETURNING id',
        [body.exceptionId, serviceId, storeId],
      );
      if (!result.rowCount) return json({ error: 'Availability exception not found.' }, 404);
      return json({ deactivatedException: result.rows[0].id });
    }

    const eligible = await pool.query(
      "SELECT 1 FROM public.provider_services WHERE id = $1 AND store_id = $2 AND status IN ('draft', 'pending_review', 'published')",
      [serviceId, storeId],
    );
    if (!eligible.rowCount) return json({ error: 'Availability can only be configured for an eligible service owned by this provider.' }, 409);

    const personId = body.personId || null;
    const resourceId = body.resourceId || null;
    if ((personId && !uuidPattern.test(personId)) || (resourceId && !uuidPattern.test(resourceId)) || (personId && resourceId)) {
      return json({ error: 'Use at most one valid personId or resourceId for a delivery scope.' }, 400);
    }

    if (body.action === 'create_rule') {
      const { weekday, startLocalTime, endLocalTime, timezone } = body;
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 ||
          typeof startLocalTime !== 'string' || !timePattern.test(startLocalTime) ||
          typeof endLocalTime !== 'string' || !timePattern.test(endLocalTime) ||
          timeSeconds(startLocalTime) >= timeSeconds(endLocalTime) ||
          typeof timezone !== 'string' || !timezone.trim() || timezone.length > 100 ||
          !validDate(body.effectiveFrom) || !validDate(body.effectiveUntil) ||
          (body.effectiveFrom && body.effectiveUntil && body.effectiveUntil < body.effectiveFrom)) {
        return json({ error: 'Weekday, local times, IANA timezone or effective dates are invalid. Overnight windows must be split across weekdays.' }, 400);
      }
      const timezoneResult = await pool.query(
        "SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name = $1 AND (position('/' IN name) > 0 OR name = 'UTC') LIMIT 1",
        [timezone],
      );
      if (!timezoneResult.rowCount) return json({ error: 'A valid IANA timezone is required.' }, 400);
      const result = await pool.query(
        'INSERT INTO public.service_availability_rules (store_id, service_id, person_id, resource_id, weekday, start_local_time, end_local_time, timezone, effective_from, effective_until) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *',
        [storeId, serviceId, personId, resourceId, weekday, startLocalTime, endLocalTime, timezone, body.effectiveFrom || null, body.effectiveUntil || null],
      );
      return json({ rule: result.rows[0] }, 201);
    }

    if (body.action === 'create_exception') {
      const startsAt = parseInstant(body.startsAt);
      const endsAt = parseInstant(body.endsAt);
      const exceptionType = body.exceptionType;
      const capacity = body.capacityOverride ?? null;
      if (!startsAt || !endsAt || endsAt <= startsAt || !exceptionTypes.includes(exceptionType) ||
          (exceptionType === 'capacity_override' && (!Number.isSafeInteger(capacity) || capacity < 1 || capacity > 10000)) ||
          (exceptionType !== 'capacity_override' && capacity !== null) ||
          (body.privateReason != null && (typeof body.privateReason !== 'string' || body.privateReason.length > 1000))) {
        return json({ error: 'Exception interval, type, capacity override or private reason is invalid.' }, 400);
      }
      const result = await pool.query(
        'INSERT INTO public.service_availability_exceptions (store_id, service_id, person_id, resource_id, starts_at, ends_at, exception_type, capacity_override, private_reason) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
        [storeId, serviceId, personId, resourceId, startsAt, endsAt, exceptionType, capacity, body.privateReason || null],
      );
      return json({ exception: result.rows[0] }, 201);
    }

    return json({ error: 'Unsupported availability action.' }, 400);
  } catch (error) {
    if (['23503', '23505', '23514', '23502', '22P02'].includes(error?.code)) {
      return json({ error: 'The availability record conflicts with service ownership, assignment or scheduling rules.' }, 409);
    }
    console.error('[provider-service-availability] write failed', error?.code || error?.message);
    return json({ error: 'Unable to update service availability.' }, 500);
  }
}
