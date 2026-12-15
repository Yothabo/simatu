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
const resourceTypes = ['room', 'chair', 'vehicle', 'equipment', 'venue', 'other'];
const assignmentRoles = ['delivery', 'lead', 'support', 'capacity'];
const locationTypes = ['business', 'venue', 'service_base', 'remote_contact'];
const coverageTypes = ['location', 'country', 'administrative_area', 'locality', 'postal_code'];
const deactivateTables = {
  location: ['store_service_locations', 'id'],
  person: ['store_service_people', 'id'],
  resource: ['store_service_resources', 'id'],
  coverage: ['provider_service_coverage', 'id'],
  assignment: ['provider_service_assignments', 'id'],
};

function resolveStore(admin, request) {
  if (admin.role === 'store_admin') return admin.store_id;
  const candidate = new URL(request.url).searchParams.get('storeId') || '';
  return uuidPattern.test(candidate) ? candidate : null;
}
function requiredText(value, max, field) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    return field + ' must contain 1 to ' + max + ' characters.';
  }
  return null;
}
function optionalText(value, max, field) {
  if (value != null && (typeof value !== 'string' || value.length > max)) {
    return field + ' must be a string of ' + max + ' characters or fewer.';
  }
  return null;
}

export default async function handler(request) {
  if (!['GET', 'POST', 'PATCH'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[provider-delivery-config] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (request.method !== 'GET' && admin.role !== 'store_admin') {
    return json({ error: 'Only the assigned provider administrator may change delivery configuration.' }, 403);
  }

  const storeId = resolveStore(admin, request);
  if (!storeId || !uuidPattern.test(storeId)) return json({ error: 'A valid provider store is required.' }, 400);
  const params = new URL(request.url).searchParams;
  const serviceId = params.get('serviceId');
  if (serviceId && !uuidPattern.test(serviceId)) return json({ error: 'Invalid serviceId.' }, 400);

  if (request.method === 'GET') {
    try {
      if (serviceId) {
        const owned = await pool.query(
          'SELECT 1 FROM public.provider_services WHERE id = $1 AND store_id = $2',
          [serviceId, storeId],
        );
        if (!owned.rowCount) return json({ error: 'Service not found.' }, 404);
      }
      const filter = serviceId ? ' AND service_id = $2' : '';
      const values = serviceId ? [storeId, serviceId] : [storeId];
      const [locations, people, resources, coverage, assignments] = await Promise.all([
        pool.query('SELECT id, name, location_type, address_line_1, address_line_2, locality, administrative_area, postal_code, country_code, public_address, is_active, created_at, updated_at FROM public.store_service_locations WHERE store_id = $1 ORDER BY name', [storeId]),
        pool.query('SELECT id, display_name, public_bio, is_active, created_at, updated_at FROM public.store_service_people WHERE store_id = $1 ORDER BY display_name', [storeId]),
        pool.query('SELECT id, resource_type, name, capacity, is_active, created_at, updated_at FROM public.store_service_resources WHERE store_id = $1 ORDER BY resource_type, name', [storeId]),
        pool.query('SELECT id, service_id, location_id, coverage_type, country_code, administrative_area, locality, postal_code, is_active, created_at FROM public.provider_service_coverage WHERE store_id = $1' + filter + ' ORDER BY created_at', values),
        pool.query('SELECT id, service_id, person_id, resource_id, assignment_role, starts_at, ends_at, is_active, created_at, updated_at FROM public.provider_service_assignments WHERE store_id = $1' + filter + ' ORDER BY created_at', values),
      ]);
      return json({
        locations: locations.rows,
        people: people.rows,
        resources: resources.rows,
        coverage: coverage.rows,
        assignments: assignments.rows,
      });
    } catch (error) {
      console.error('[provider-delivery-config] read failed', error?.code || error?.message);
      return json({ error: 'Provider delivery configuration is temporarily unavailable.' }, 500);
    }
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'A valid delivery configuration object is required.' }, 400);

  try {
    if (request.method === 'PATCH') {
      const entityType = body.entityType;
      const entityId = typeof body.entityId === 'string' ? body.entityId : '';
      if (!deactivateTables[entityType] || !uuidPattern.test(entityId) || body.isActive !== false) {
        return json({ error: 'Only deactivation of a valid delivery configuration record is supported.' }, 400);
      }
      if (entityType === 'location') {
        const used = await pool.query(
          'SELECT 1 FROM public.provider_service_coverage WHERE location_id = $1 AND store_id = $2 AND is_active IS TRUE LIMIT 1',
          [entityId, storeId],
        );
        if (used.rowCount) return json({ error: 'Remove or deactivate this location coverage before deactivating the location.' }, 409);
      }
      if (entityType === 'assignment') {
        const assignment = await pool.query(
          'SELECT service_id, person_id, resource_id FROM public.provider_service_assignments WHERE id = $1 AND store_id = $2',
          [entityId, storeId],
        );
        if (!assignment.rowCount) return json({ error: 'Delivery configuration record not found.' }, 404);
        const row = assignment.rows[0];
        const scopes = [
          ...(row.person_id ? [{ column: 'person_id', id: row.person_id }] : []),
          ...(row.resource_id ? [{ column: 'resource_id', id: row.resource_id }] : []),
        ];
        const references = await Promise.all(scopes.flatMap((scope) => [
          pool.query('SELECT 1 FROM public.service_availability_rules WHERE service_id = $1 AND store_id = $2 AND ' + scope.column + ' = $3 AND is_active IS TRUE LIMIT 1', [row.service_id, storeId, scope.id]),
          pool.query('SELECT 1 FROM public.service_availability_exceptions WHERE service_id = $1 AND store_id = $2 AND ' + scope.column + ' = $3 AND is_active IS TRUE LIMIT 1', [row.service_id, storeId, scope.id]),
        ]));
        if (references.some((result) => result.rowCount)) return json({ error: 'Deactivate this person/resource availability before removing its service assignment.' }, 409);
      }
      if (entityType === 'person' || entityType === 'resource') {
        const column = entityType === 'person' ? 'person_id' : 'resource_id';
        const used = await pool.query(
          'SELECT 1 FROM public.provider_service_assignments WHERE ' + column + ' = $1 AND store_id = $2 AND is_active IS TRUE LIMIT 1',
          [entityId, storeId],
        );
        if (used.rowCount) return json({ error: 'Remove or deactivate active service assignments before deactivating this delivery record.' }, 409);
      }
      const [table, idColumn] = deactivateTables[entityType];
      const result = await pool.query(
        'UPDATE public.' + table + ' SET is_active = FALSE' +
          (['location', 'person', 'resource'].includes(entityType) ? ', updated_at = NOW()' : '') +
          ' WHERE ' + idColumn + ' = $1 AND store_id = $2 RETURNING id',
        [entityId, storeId],
      );
      if (!result.rowCount) return json({ error: 'Delivery configuration record not found.' }, 404);
      return json({ deactivated: result.rows[0].id });
    }

    const action = body.action;
    if (action === 'create_location') {
      const invalid = requiredText(body.name, 120, 'name')
        || requiredText(body.locality, 120, 'locality')
        || requiredText(body.countryCode, 2, 'countryCode')
        || optionalText(body.addressLine1, 200, 'addressLine1')
        || optionalText(body.addressLine2, 200, 'addressLine2')
        || optionalText(body.administrativeArea, 120, 'administrativeArea')
        || optionalText(body.postalCode, 24, 'postalCode');
      if (invalid) return json({ error: invalid }, 400);
      if (!locationTypes.includes(body.locationType || 'business') || !/^[A-Z]{2}$/.test(body.countryCode)) return json({ error: 'locationType or countryCode is invalid.' }, 400);
      if (body.publicAddress !== undefined && typeof body.publicAddress !== 'boolean') return json({ error: 'publicAddress must be a boolean.' }, 400);
      const remote = (body.locationType || 'business') === 'remote_contact';
      if (remote && (body.addressLine1 || body.addressLine2)) return json({ error: 'Remote contact locations cannot contain a street address.' }, 400);
      const result = await pool.query(
        'INSERT INTO public.store_service_locations (store_id, name, location_type, address_line_1, address_line_2, locality, administrative_area, postal_code, country_code, public_address) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, name, location_type, locality, administrative_area, postal_code, country_code, public_address, is_active',
        [storeId, body.name.trim(), body.locationType || 'business', body.addressLine1 || null, body.addressLine2 || null, body.locality.trim(), body.administrativeArea || null, body.postalCode || null, body.countryCode, body.publicAddress === true],
      );
      return json({ location: result.rows[0] }, 201);
    }

    if (action === 'create_person') {
      const invalid = requiredText(body.displayName, 120, 'displayName') || optionalText(body.publicBio, 1000, 'publicBio');
      if (invalid) return json({ error: invalid }, 400);
      const result = await pool.query(
        'INSERT INTO public.store_service_people (store_id, display_name, public_bio) VALUES ($1,$2,$3) RETURNING id, display_name, public_bio, is_active',
        [storeId, body.displayName.trim(), body.publicBio || null],
      );
      return json({ person: result.rows[0] }, 201);
    }

    if (action === 'create_resource') {
      const invalid = requiredText(body.name, 120, 'name');
      if (invalid) return json({ error: invalid }, 400);
      if (!resourceTypes.includes(body.resourceType) || !Number.isSafeInteger(body.capacity ?? 1) || (body.capacity ?? 1) < 1 || (body.capacity ?? 1) > 10000) {
        return json({ error: 'resourceType or capacity is invalid.' }, 400);
      }
      const result = await pool.query(
        'INSERT INTO public.store_service_resources (store_id, resource_type, name, capacity) VALUES ($1,$2,$3,$4) RETURNING id, resource_type, name, capacity, is_active',
        [storeId, body.resourceType, body.name.trim(), body.capacity ?? 1],
      );
      return json({ resource: result.rows[0] }, 201);
    }

    if (action === 'add_coverage') {
      const serviceIdValue = typeof body.serviceId === 'string' ? body.serviceId : '';
      if (!uuidPattern.test(serviceIdValue) || !coverageTypes.includes(body.coverageType)) return json({ error: 'A valid serviceId and coverageType are required.' }, 400);
      const coverage = {
        location_id: null,
        country_code: null,
        administrative_area: null,
        locality: null,
        postal_code: null,
      };
      if (body.coverageType === 'location') {
        if (!uuidPattern.test(String(body.locationId || ''))) return json({ error: 'A valid locationId is required.' }, 400);
        coverage.location_id = body.locationId;
      } else {
        if (typeof body.countryCode !== 'string' || !/^[A-Z]{2}$/.test(body.countryCode)) return json({ error: 'countryCode must be a two-letter uppercase code.' }, 400);
        coverage.country_code = body.countryCode;
        if (body.coverageType === 'administrative_area') {
          const invalidArea = requiredText(body.administrativeArea, 120, 'administrativeArea');
          if (invalidArea) return json({ error: invalidArea }, 400);
          coverage.administrative_area = body.administrativeArea.trim();
        } else if (body.coverageType === 'locality') {
          const invalidLocality = requiredText(body.locality, 120, 'locality');
          if (invalidLocality) return json({ error: invalidLocality }, 400);
          coverage.locality = body.locality.trim();
        } else if (body.coverageType === 'postal_code') {
          const invalidPostalCode = requiredText(body.postalCode, 24, 'postalCode');
          if (invalidPostalCode) return json({ error: invalidPostalCode }, 400);
          coverage.postal_code = body.postalCode.trim();
        }
      }
      const draft = await pool.query(
        "SELECT 1 FROM public.provider_services WHERE id = $1 AND store_id = $2 AND status = 'draft'",
        [serviceIdValue, storeId],
      );
      if (!draft.rowCount) return json({ error: 'Coverage can only be changed for a draft service owned by this provider.' }, 409);
      if (coverage.location_id) {
        const location = await pool.query(
          'SELECT 1 FROM public.store_service_locations WHERE id = $1 AND store_id = $2 AND is_active IS TRUE',
          [coverage.location_id, storeId],
        );
        if (!location.rowCount) return json({ error: 'Coverage must reference an active location owned by this provider.' }, 409);
      }
      const result = await pool.query(
        'INSERT INTO public.provider_service_coverage (store_id, service_id, location_id, coverage_type, country_code, administrative_area, locality, postal_code) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *',
        [storeId, serviceIdValue, coverage.location_id, body.coverageType, coverage.country_code, coverage.administrative_area, coverage.locality, coverage.postal_code],
      );
      return json({ coverage: result.rows[0] }, 201);
    }

    if (action === 'assign_delivery') {
      const serviceIdValue = typeof body.serviceId === 'string' ? body.serviceId : '';
      const personId = body.personId || null;
      const resourceId = body.resourceId || null;
      if (!uuidPattern.test(serviceIdValue) || (!personId && !resourceId) || (personId && !uuidPattern.test(personId)) || (resourceId && !uuidPattern.test(resourceId))) {
        return json({ error: 'A valid serviceId and at least one valid personId or resourceId are required.' }, 400);
      }
      if (!assignmentRoles.includes(body.assignmentRole || 'delivery')) return json({ error: 'assignmentRole is invalid.' }, 400);
      const hasOffset = (value) => typeof value === 'string' && /(Z|[+-]\d{2}:\d{2})$/i.test(value);
      const startsAt = body.startsAt == null ? null : new Date(body.startsAt);
      const endsAt = body.endsAt == null ? null : new Date(body.endsAt);
      if ((body.startsAt != null && (!hasOffset(body.startsAt) || Number.isNaN(startsAt.getTime()))) || (body.endsAt != null && (!hasOffset(body.endsAt) || Number.isNaN(endsAt.getTime()))) || (startsAt && endsAt && endsAt <= startsAt)) {
        return json({ error: 'Assignment dates are invalid.' }, 400);
      }
      const draft = await pool.query(
        "SELECT 1 FROM public.provider_services WHERE id = $1 AND store_id = $2 AND status = 'draft'",
        [serviceIdValue, storeId],
      );
      if (!draft.rowCount) return json({ error: 'Delivery assignments can only be changed for a draft service owned by this provider.' }, 409);
      const result = await pool.query(
        'INSERT INTO public.provider_service_assignments (store_id, service_id, person_id, resource_id, assignment_role, starts_at, ends_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *',
        [storeId, serviceIdValue, personId, resourceId, body.assignmentRole || 'delivery', startsAt, endsAt],
      );
      return json({ assignment: result.rows[0] }, 201);
    }

    return json({ error: 'Unsupported delivery configuration action.' }, 400);
  } catch (error) {
    if (['23503', '23505', '23514', '23502', '22P02'].includes(error?.code)) {
      return json({ error: 'The requested delivery configuration conflicts with provider ownership or validation rules.' }, 409);
    }
    console.error('[provider-delivery-config] write failed', error?.code || error?.message);
    return json({ error: 'Unable to update provider delivery configuration.' }, 500);
  }
}
