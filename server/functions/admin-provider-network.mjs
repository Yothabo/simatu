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

export default async function handler(request) {
  if (!['GET', 'PATCH'].includes(request.method)) {
    return json({ error: 'Method not allowed.' }, 405);
  }

  let admin;
  try {
    admin = await requireAdmin(request, pool);
  } catch (error) {
    console.error('[admin-provider-network] authentication failed', error?.code || error?.message);
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }

  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') {
    return json({ error: 'Platform administrator access is required.' }, 403);
  }

  if (request.method === 'PATCH') {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'A valid provider review action is required.' }, 400);
    if (body.action === 'configure_request_policy') {
      const expiry = Number(body.requestExpiryMinutes);
      const retention = body.guestRetentionDays == null || body.guestRetentionDays === '' ? null : Number(body.guestRetentionDays);
      const maxRounds = Number(body.maxOfferRounds);
      const isActive = body.isActive === true;
      if (!Number.isInteger(expiry) || expiry < 5 || expiry > 10080
        || (retention !== null && (!Number.isInteger(retention) || retention < 1 || retention > 3650))
        || !Number.isInteger(maxRounds) || maxRounds < 1 || maxRounds > 10
        || typeof body.isActive !== 'boolean') {
        return json({ error: 'Request expiry, guest retention, offer rounds and activation state are invalid.' }, 400);
      }
      const result = await pool.query(
        `INSERT INTO public.service_request_policies
          (id, is_active, request_expiry_minutes, guest_retention_days, max_offer_rounds, updated_by, updated_at)
         VALUES (1,$1,$2,$3,$4,$5,NOW())
         ON CONFLICT (id) DO UPDATE SET
           is_active = EXCLUDED.is_active,
           request_expiry_minutes = EXCLUDED.request_expiry_minutes,
           guest_retention_days = EXCLUDED.guest_retention_days,
           max_offer_rounds = EXCLUDED.max_offer_rounds,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW()
         RETURNING id, is_active, request_expiry_minutes, guest_retention_days, max_offer_rounds, updated_at`,
        [isActive, expiry, retention, maxRounds, admin.id],
      );
      return json({ policy: result.rows[0] });
    }
    if (body.action === 'set_commission_policy') {
      const name = typeof body.policyName === 'string' ? body.policyName.trim() : '';
      const basisPoints = Number(body.commissionBasisPoints);
      const effectiveFrom = typeof body.effectiveFrom === 'string' ? body.effectiveFrom : '';
      const effectiveUntil = body.effectiveUntil == null || body.effectiveUntil === '' ? null : String(body.effectiveUntil);
      if (body.isActive === true) {
        return json({ error: 'Commission policies must be created as drafts and independently approved before activation.' }, 409);
      }
      if (name.length < 2 || name.length > 120 || !Number.isInteger(basisPoints)
        || basisPoints < 0 || basisPoints > 10000 || !Number.isFinite(Date.parse(effectiveFrom))
        || (effectiveUntil !== null && (!Number.isFinite(Date.parse(effectiveUntil))
          || Date.parse(effectiveUntil) <= Date.parse(effectiveFrom)))) {
        return json({ error: 'Commission policy name, basis points and effective dates are invalid.' }, 400);
      }
      const result = await pool.query(
        `INSERT INTO public.provider_commission_policies
          (policy_name, commission_basis_points, effective_from, effective_until, is_active, created_by)
         VALUES ($1,$2,$3,$4,FALSE,$5)
         RETURNING id, policy_name, commission_basis_points, effective_from, effective_until, is_active`,
        [name, basisPoints, effectiveFrom, effectiveUntil, admin.id],
      );
      return json({ commissionPolicy: result.rows[0], approval_required: true }, 201);
    }

    if (body.action === 'approve_commission_policy') {
      const policyId = String(body.policyId || '');
      if (!uuidPattern.test(policyId)) return json({ error: 'A valid policyId is required.' }, 400);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const policy = await client.query(
          `SELECT id, created_by, effective_from, effective_until, is_active
           FROM public.provider_commission_policies WHERE id=$1 FOR UPDATE`,
          [policyId],
        );
        if (!policy.rowCount) {
          await client.query('ROLLBACK');
          return json({ error: 'Commission policy not found.' }, 404);
        }
        if (policy.rows[0].created_by === admin.id) {
          await client.query('ROLLBACK');
          return json({ error: 'A different administrator must approve the commission policy.' }, 403);
        }
        if (policy.rows[0].effective_from > new Date()
          || (policy.rows[0].effective_until && policy.rows[0].effective_until <= new Date())) {
          await client.query('ROLLBACK');
          return json({ error: 'The commission policy is outside its effective date window.' }, 409);
        }
        await client.query('UPDATE public.provider_commission_policies SET is_active=FALSE WHERE is_active IS TRUE');
        await client.query('UPDATE public.provider_commission_policies SET is_active=TRUE WHERE id=$1', [policyId]);
        await client.query(
          `INSERT INTO public.provider_commission_policy_approvals
            (policy_id,approval_status,submitted_by,approved_by,approval_note)
           VALUES ($1,'approved',$2,$3,$4)`,
          [policyId, policy.rows[0].created_by, admin.id,
            typeof body.approvalNote === 'string' ? body.approvalNote.trim().slice(0,1000) : null],
        );
        await client.query('COMMIT');
        return json({ approved: true, policyId, isActive: true });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] commission policy approval failed', error?.code || error?.message);
        return json({ error: 'Unable to approve commission policy.' }, 500);
      } finally {
        client.release();
      }
    }

    if (body.action === 'resolve_booking_dispute') {
      const bookingId = String(body.bookingId || '');
      const outcome = String(body.outcome || '');
      const idempotencyKey = String(body.idempotencyKey || request.headers.get('idempotency-key') || '');
      if (!uuidPattern.test(bookingId) || !['provider_favourable', 'customer_favourable', 'partial'].includes(outcome)
        || idempotencyKey.length < 8 || idempotencyKey.length > 120) {
        return json({ error: 'A valid booking, dispute outcome and Idempotency-Key are required.' }, 400);
      }
      if (outcome !== 'provider_favourable') {
        return json({ error: 'Customer-favourable and partial dispute outcomes remain blocked until their commission treatment is explicitly approved.' }, 409);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const current = await client.query(
          `SELECT id,provider_id,status FROM public.provider_service_bookings
           WHERE id=$1 FOR UPDATE`, [bookingId],
        );
        if (!current.rowCount) {
          await client.query('ROLLBACK');
          return json({ error: 'Booking not found.' }, 404);
        }
        if (current.rows[0].status === 'cancelled') {
          const priorResolution = await client.query(
            `SELECT 1 FROM public.provider_service_booking_events
             WHERE booking_id=$1 AND event_type='booking.dispute_resolved' AND idempotency_key=$2
             LIMIT 1`,
            [bookingId,idempotencyKey],
          );
          if (!priorResolution.rowCount) {
            await client.query('ROLLBACK');
            return json({ error: 'Only a disputed booking can be resolved.' }, 409);
          }
          await client.query('COMMIT');
          return json({ resolved: true, bookingId, outcome, idempotent_replay: true });
        }
        if (current.rows[0].status !== 'disputed') {
          await client.query('ROLLBACK');
          return json({ error: 'Only a disputed booking can be resolved.' }, 409);
        }
        await client.query(`UPDATE public.provider_service_bookings SET status='cancelled',updated_at=NOW() WHERE id=$1`, [bookingId]);
        await client.query(
          `INSERT INTO public.provider_service_booking_events
            (booking_id,provider_id,actor_type,actor_user_id,event_type,previous_status,next_status,event_payload,idempotency_key)
           VALUES ($1,$2,'admin',$3,'booking.dispute_resolved','disputed','cancelled',$4::jsonb,$5)`,
          [bookingId,current.rows[0].provider_id,admin.id,
            JSON.stringify({outcome,commission_action:'release_hold'}),idempotencyKey],
        );
        await client.query('COMMIT');
        return json({ resolved: true, bookingId, outcome, commission_action: 'release_hold' });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] dispute resolution failed', error?.code || error?.message);
        return json({ error: 'Unable to resolve provider booking dispute.' }, 500);
      } finally {
        client.release();
      }
    }

    if (body.action === 'create_commission_allocation') {
      const fields = [
        'infrastructureOperationsBps', 'discoveryAcquisitionBps',
        'communityInvestmentBps', 'promotionsBenefitsBps', 'retainedOperatingBps',
      ];
      const values = fields.map((key) => body[key] == null || body[key] === '' ? null : Number(body[key]));
      if (values.some((value) => value !== null && (!Number.isInteger(value) || value < 0 || value > 10000))) {
        return json({ error: 'Allocation percentages must be integer basis points from 0 to 10000.' }, 400);
      }
      const result = await pool.query(
        `INSERT INTO public.provider_commission_allocation_configs(
          infrastructure_operations_bps,discovery_acquisition_bps,community_investment_bps,
          promotions_benefits_bps,retained_operating_bps,created_by
        ) VALUES ($1,$2,$3,$4,$5,$6)
        RETURNING id,config_status,infrastructure_operations_bps,discovery_acquisition_bps,
          community_investment_bps,promotions_benefits_bps,retained_operating_bps`,
        [...values,admin.id],
      );
      return json({ allocationConfig: result.rows[0], approval_required: true }, 201);
    }

    if (body.action === 'approve_commission_allocation') {
      const configId = String(body.configId || '');
      const effectiveFrom = typeof body.effectiveFrom === 'string' ? body.effectiveFrom : '';
      if (!uuidPattern.test(configId) || !Number.isFinite(Date.parse(effectiveFrom))) {
        return json({ error: 'A valid allocation config and effectiveFrom timestamp are required.' }, 400);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const current = await client.query(
          `SELECT * FROM public.provider_commission_allocation_configs WHERE id=$1 FOR UPDATE`,
          [configId],
        );
        if (!current.rowCount) {
          await client.query('ROLLBACK');
          return json({ error: 'Allocation configuration not found.' }, 404);
        }
        const row = current.rows[0];
        const values = [
          row.infrastructure_operations_bps,row.discovery_acquisition_bps,
          row.community_investment_bps,row.promotions_benefits_bps,row.retained_operating_bps,
        ];
        if (row.created_by === admin.id) {
          await client.query('ROLLBACK');
          return json({ error: 'A different administrator must approve the allocation split.' }, 403);
        }
        if (row.config_status !== 'draft' || values.some((value) => value == null)
          || values.reduce((sum,value) => sum + value,0) !== 10000) {
          await client.query('ROLLBACK');
          return json({ error: 'All five allocation percentages must be supplied and total exactly 100%.' }, 409);
        }
        await client.query(
          `UPDATE public.provider_commission_allocation_configs
           SET config_status='approved',approved_by=$2,approved_at=NOW(),effective_from=$3
           WHERE id=$1`,
          [configId,admin.id,effectiveFrom],
        );
        await client.query('COMMIT');
        return json({ approved: true, configId });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] allocation approval failed', error?.code || error?.message);
        return json({ error: 'Unable to approve commission allocation.' }, 500);
      } finally { client.release(); }
    }

    if (body.action === 'activate_commission_allocation') {
      const configId = String(body.configId || '');
      if (!uuidPattern.test(configId)) return json({ error: 'A valid configId is required.' }, 400);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const current = await client.query(
          `SELECT id,config_status,effective_from,effective_until FROM public.provider_commission_allocation_configs
           WHERE id=$1 FOR UPDATE`, [configId],
        );
        if (!current.rowCount || current.rows[0].config_status !== 'approved'
          || current.rows[0].effective_from > new Date()
          || (current.rows[0].effective_until && current.rows[0].effective_until <= new Date())) {
          await client.query('ROLLBACK');
          return json({ error: 'Only an approved, currently effective allocation configuration can be activated.' }, 409);
        }
        await client.query(`UPDATE public.provider_commission_allocation_configs SET config_status='retired' WHERE config_status='active'`);
        await client.query(`UPDATE public.provider_commission_allocation_configs SET config_status='active' WHERE id=$1`,[configId]);
        const captures = await client.query(
          `SELECT id FROM public.provider_commission_journal_transactions
           WHERE source_type='booking_capture'
           AND created_at >= $1 AND NOT EXISTS (
             SELECT 1 FROM public.provider_commission_allocations a
             WHERE a.capture_transaction_id=provider_commission_journal_transactions.id
           )`,
          [current.rows[0].effective_from],
        );
        for (const capture of captures.rows) {
          await client.query('SELECT public.allocate_provider_commission_capture($1)',[capture.id]);
        }
        await client.query('COMMIT');
        return json({ activated: true, configId, backfilledCaptures: captures.rowCount });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] allocation activation failed', error?.code || error?.message);
        return json({ error: 'Unable to activate commission allocation.' }, 500);
      } finally { client.release(); }
    }

    if (body.action === 'issue_commission_statement') {
      const providerId = String(body.providerId || '');
      const year = Number(body.year);
      const month = Number(body.month);
      if (!uuidPattern.test(providerId) || !Number.isInteger(year) || !Number.isInteger(month)) {
        return json({ error: 'A valid providerId, year and month are required.' }, 400);
      }
      try {
        const result = await pool.query(
          'SELECT public.issue_provider_commission_statement($1,$2,$3,$4) AS statement_id',
          [providerId,year,month,admin.id],
        );
        return json({ issued: true, statementId: result.rows[0].statement_id }, 201);
      } catch (error) {
        console.error('[admin-provider-network] statement issue failed', error?.code || error?.message);
        return json({ error: error?.code === '22023' ? error.message : 'Unable to issue provider commission statement.' }, error?.code === '22023' ? 400 : 500);
      }
    }

    if (body.action === 'verify_commission_topup') {
      const topupId = String(body.topupId || '');
      if (!uuidPattern.test(topupId)) return json({ error: 'A valid topupId is required.' }, 400);
      const result = await pool.query(
        `UPDATE public.provider_commission_topups
         SET topup_status='verified',verified_by=$2,verified_at=NOW(),
             verification_note=$3
         WHERE id=$1 AND topup_status='pending' AND submitted_by::text <> $2::text
         RETURNING id,provider_id,amount_minor,currency_code,topup_status,verified_at`,
        [topupId,admin.id,typeof body.note === 'string' ? body.note.trim().slice(0,1000) : null],
      );
      if (!result.rowCount) return json({ error: 'Pending top-up not found or independent verification is not permitted.' }, 409);
      return json({ topup: result.rows[0] });
    }

    if (body.action === 'post_commission_topup') {
      const topupId = String(body.topupId || '');
      if (!uuidPattern.test(topupId)) return json({ error: 'A valid topupId is required.' }, 400);
      try {
        const result = await pool.query(
          'SELECT public.post_verified_provider_commission_topup($1,$2) AS transaction_id',
          [topupId,admin.id],
        );
        return json({ posted: true, transactionId: result.rows[0].transaction_id });
      } catch (error) {
        console.error('[admin-provider-network] top-up posting blocked or failed', error?.code || error?.message);
        return json({ error: error?.code === '55000' ? error.message : 'Unable to post provider top-up.' }, error?.code === '55000' ? 409 : 500);
      }
    }

    if (body.action === 'record_commission_internal_cost') {
      const costCentre = String(body.costCentre || '');
      const vendorName = String(body.vendorName || '').trim();
      const description = String(body.description || '').trim();
      const amountMinor = Number(body.amountMinor);
      const incurredOn = String(body.incurredOn || '');
      const evidenceReference = String(body.evidenceReference || '').trim();
      const allowedCentres = ['infrastructure_operations','discovery_acquisition','community_investment','promotions_benefits','retained_operating'];
      if (!allowedCentres.includes(costCentre) || vendorName.length < 2 || vendorName.length > 160
        || description.length < 2 || description.length > 500 || !Number.isSafeInteger(amountMinor) || amountMinor < 0
        || !/^\d{4}-\d{2}-\d{2}$/.test(incurredOn) || evidenceReference.length < 4 || evidenceReference.length > 500) {
        return json({ error: 'Internal cost centre, vendor, amount, incurred date and evidence are required.' }, 400);
      }
      const result = await pool.query(
        `INSERT INTO public.provider_commission_internal_costs
          (cost_centre,vendor_name,description,amount_minor,incurred_on,evidence_reference,recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id,cost_centre,vendor_name,description,amount_minor,incurred_on,created_at`,
        [costCentre,vendorName,description,amountMinor,incurredOn,evidenceReference,admin.id],
      );
      return json({ internalCost: result.rows[0], independent_review_required: true }, 201);
    }

    if (body.action === 'review_commission_internal_cost') {
      const costId = String(body.costId || '');
      const decision = String(body.decision || '');
      if (!uuidPattern.test(costId) || !['approved','rejected'].includes(decision)) {
        return json({ error: 'A valid costId and approval decision are required.' }, 400);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const cost = await client.query(
          `SELECT id,recorded_by FROM public.provider_commission_internal_costs WHERE id=$1 FOR UPDATE`,
          [costId],
        );
        if (!cost.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Internal cost not found.' }, 404); }
        if (cost.rows[0].recorded_by === admin.id) {
          await client.query('ROLLBACK');
          return json({ error: 'A different administrator must review this cost record.' }, 403);
        }
        await client.query(
          `INSERT INTO public.provider_commission_internal_cost_approvals
            (cost_id,decision,recorded_by,reviewed_by,approval_note)
           VALUES ($1,$2,$3,$4,$5)`,
          [costId,decision,cost.rows[0].recorded_by,admin.id,
            typeof body.note === 'string' ? body.note.trim().slice(0,1000) : null],
        );
        await client.query('COMMIT');
        return json({ reviewed: true, costId, decision });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] internal cost review failed', error?.code || error?.message);
        return json({ error: 'Unable to review internal cost.' }, 500);
      } finally { client.release(); }
    }

    if (body.action === 'record_community_movement') {
      const movementType = String(body.movementType || '');
      const amountMinor = Number(body.amountMinor);
      const programmeName = String(body.programmeName || '').trim();
      const recipientOrSupplier = String(body.recipientOrSupplier || '').trim();
      const purpose = String(body.purpose || '').trim();
      const evidenceReference = String(body.evidenceReference || '').trim();
      if (!['inflow','outflow'].includes(movementType) || !Number.isSafeInteger(amountMinor) || amountMinor <= 0
        || programmeName.length < 2 || programmeName.length > 160
        || recipientOrSupplier.length < 2 || recipientOrSupplier.length > 160
        || purpose.length < 2 || purpose.length > 500
        || evidenceReference.length < 4 || evidenceReference.length > 500) {
        return json({ error: 'Community movement type, positive amount, programme, recipient, purpose and evidence are required.' }, 400);
      }
      const result = await pool.query(
        `INSERT INTO public.provider_commission_community_movements
          (movement_type,amount_minor,programme_name,recipient_or_supplier,purpose,evidence_reference,recorded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id,movement_type,amount_minor,programme_name,recipient_or_supplier,purpose,created_at`,
        [movementType,amountMinor,programmeName,recipientOrSupplier,purpose,evidenceReference,admin.id],
      );
      return json({ communityMovement: result.rows[0], independent_review_required: true }, 201);
    }

    if (body.action === 'review_community_movement') {
      const movementId = String(body.movementId || '');
      const decision = String(body.decision || '');
      if (!uuidPattern.test(movementId) || !['approved','rejected'].includes(decision)) {
        return json({ error: 'A valid movementId and approval decision are required.' }, 400);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const movement = await client.query(
          `SELECT id,recorded_by FROM public.provider_commission_community_movements WHERE id=$1 FOR UPDATE`,
          [movementId],
        );
        if (!movement.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Community movement not found.' }, 404); }
        if (movement.rows[0].recorded_by === admin.id) {
          await client.query('ROLLBACK');
          return json({ error: 'A different administrator must review this community movement.' }, 403);
        }
        await client.query(
          `INSERT INTO public.provider_commission_community_movement_approvals
            (movement_id,decision,recorded_by,reviewed_by,approval_note)
           VALUES ($1,$2,$3,$4,$5)`,
          [movementId,decision,movement.rows[0].recorded_by,admin.id,
            typeof body.note === 'string' ? body.note.trim().slice(0,1000) : null],
        );
        await client.query('COMMIT');
        return json({ reviewed: true, movementId, decision });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] community movement review failed', error?.code || error?.message);
        return json({ error: 'Unable to review community movement.' }, 500);
      } finally { client.release(); }
    }

    if (body.action === 'request_commission_adjustment') {
      const providerId = String(body.providerId || '');
      const direction = String(body.direction || '');
      const amountMinor = Number(body.amountMinor);
      const reason = String(body.reason || '').trim();
      const evidenceReference = String(body.evidenceReference || '').trim();
      if (!uuidPattern.test(providerId) || !['credit','debit'].includes(direction)
        || !Number.isSafeInteger(amountMinor) || amountMinor <= 0
        || reason.length < 8 || reason.length > 1000
        || evidenceReference.length < 4 || evidenceReference.length > 500) {
        return json({ error: 'Provider, adjustment direction, positive amount, reason and evidence are required.' }, 400);
      }
      const result = await pool.query(
        `INSERT INTO public.provider_commission_adjustment_requests
          (provider_id,adjustment_direction,amount_minor,reason,evidence_reference,requested_by)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING id,provider_id,adjustment_direction,amount_minor,created_at`,
        [providerId,direction,amountMinor,reason,evidenceReference,admin.id],
      );
      return json({ adjustmentRequest: result.rows[0], independent_review_and_posting_required: true }, 201);
    }

    if (body.action === 'review_commission_adjustment') {
      const requestId = String(body.requestId || '');
      const decision = String(body.decision || '');
      if (!uuidPattern.test(requestId) || !['approved','rejected'].includes(decision)) {
        return json({ error: 'A valid requestId and approval decision are required.' }, 400);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const adjustment = await client.query(
          `SELECT id,requested_by FROM public.provider_commission_adjustment_requests WHERE id=$1 FOR UPDATE`,
          [requestId],
        );
        if (!adjustment.rowCount) { await client.query('ROLLBACK'); return json({ error: 'Adjustment request not found.' }, 404); }
        if (adjustment.rows[0].requested_by === admin.id) {
          await client.query('ROLLBACK');
          return json({ error: 'A different administrator must approve this adjustment.' }, 403);
        }
        await client.query(
          `INSERT INTO public.provider_commission_adjustment_approvals
            (request_id,decision,requested_by,reviewed_by,approval_note)
           VALUES ($1,$2,$3,$4,$5)`,
          [requestId,decision,adjustment.rows[0].requested_by,admin.id,
            typeof body.note === 'string' ? body.note.trim().slice(0,1000) : null],
        );
        await client.query('COMMIT');
        return json({ reviewed: true, requestId, decision });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] adjustment review failed', error?.code || error?.message);
        return json({ error: 'Unable to review commission adjustment.' }, 500);
      } finally { client.release(); }
    }

    if (body.action === 'post_commission_adjustment') {
      const requestId = String(body.requestId || '');
      if (!uuidPattern.test(requestId)) return json({ error: 'A valid requestId is required.' }, 400);
      try {
        const result = await pool.query(
          'SELECT public.post_provider_commission_adjustment($1,$2) AS transaction_id',
          [requestId,admin.id],
        );
        return json({ posted: true, transactionId: result.rows[0].transaction_id });
      } catch (error) {
        console.error('[admin-provider-network] adjustment posting failed', error?.code || error?.message);
        const status = ['42501','55000'].includes(error?.code) ? 409 : error?.code === 'P0001' ? 409 : 500;
        return json({ error: error?.message || 'Unable to post commission adjustment.' }, status);
      }
    }

    if (body.action === 'review_provider') {
      const providerId = String(body.providerId || '');
      const decision = String(body.decision || '');
      const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : null;
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(providerId)
        || !['approve', 'reject', 'suspend'].includes(decision)) {
        return json({ error: 'A valid provider and review decision are required.' }, 400);
      }
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const current = await client.query(
          'SELECT status FROM public.providers WHERE id = $1 FOR UPDATE',
          [providerId],
        );
        const profile = await client.query(
          'SELECT profile_status FROM public.provider_profiles WHERE provider_id = $1 FOR UPDATE',
          [providerId],
        );
        if (!current.rowCount || !profile.rowCount) {
          await client.query('ROLLBACK');
          return json({ error: 'Provider not found.' }, 404);
        }
        if (decision === 'approve' && profile.rows[0].profile_status !== 'pending_review') {
          await client.query('ROLLBACK');
          return json({ error: 'Only a submitted provider profile can be approved.' }, 409);
        }
        const providerStatus = decision === 'approve' ? 'approved' : decision === 'suspend' ? 'suspended' : 'draft';
        const profileStatus = decision === 'approve' ? 'published' : decision === 'suspend' ? 'suspended' : 'draft';
        await client.query(
          'UPDATE public.providers SET status = $1, reviewed_by = $2, reviewed_at = NOW(), review_note = $3, updated_at = NOW() WHERE id = $4',
          [providerStatus, admin.id, note, providerId],
        );
        await client.query(
          'UPDATE public.provider_profiles SET profile_status = $1, updated_at = NOW() WHERE provider_id = $2',
          [profileStatus, providerId],
        );
        await client.query('COMMIT');
        return json({ reviewed: true, provider_id: providerId, provider_status: providerStatus, profile_status: profileStatus, review_note: note });
      } catch (error) {
        await client.query('ROLLBACK').catch(() => {});
        console.error('[admin-provider-network] provider review failed', error?.code || error?.message);
        return json({ error: 'Unable to update provider review status.' }, 500);
      } finally { client.release(); }
    }
    if (body.action === 'review_category') {
      const providerId = String(body.providerId || '');
      const categorySlug = String(body.categorySlug || '');
      const decision = String(body.decision || '');
      const status = decision === 'approve' ? 'approved' : decision === 'reject' ? 'rejected' : decision === 'suspend' ? 'suspended' : '';
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(providerId)
        || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(categorySlug) || !status) {
        return json({ error: 'A valid provider category review decision is required.' }, 400);
      }
      const result = await pool.query(
        `UPDATE public.provider_service_taxonomy_categories
         SET participation_status = $1, reviewed_at = NOW(), reviewed_by = $2,
             review_note = $3
         WHERE provider_id = $4 AND category_slug = $5
         RETURNING provider_id, category_slug, participation_status, reviewed_at`,
        [status, admin.id, typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : null, providerId, categorySlug],
      );
      if (!result.rowCount) return json({ error: 'Provider category application not found.' }, 404);
      return json({ participation: result.rows[0] });
    }
    return json({ error: 'Unsupported provider review action.' }, 400);
  }

  try {
    const result = await pool.query(`
      SELECT
        s.id AS store_id,
        s.name AS store_name,
        s.slug AS store_slug,
        s.is_active AS store_is_active,
        s.created_at AS store_created_at,
        p.display_name,
        p.short_description,
        p.profile_status,
        p.updated_at AS profile_updated_at,
        COALESCE(categories.items, '[]'::json) AS categories,
        COALESCE(services.total, 0)::integer AS services_total,
        COALESCE(services.draft, 0)::integer AS services_draft,
        COALESCE(services.pending_review, 0)::integer AS services_pending_review,
        COALESCE(services.published, 0)::integer AS services_published,
        COALESCE(services.suspended, 0)::integer AS services_suspended
      FROM public.stores s
      INNER JOIN public.store_provider_profiles p ON p.store_id = s.id
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
          'id', mc.id,
          'name', mc.name,
          'slug', mc.slug,
          'is_primary', smc.is_primary,
          'participation_status', smc.participation_status
        ) ORDER BY smc.is_primary DESC, mc.sort_order, mc.name) AS items
        FROM public.store_marketplace_categories smc
        JOIN public.marketplace_categories mc ON mc.id = smc.marketplace_category_id
        WHERE smc.store_id = s.id
      ) categories ON TRUE
      LEFT JOIN LATERAL (
        SELECT
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'draft') AS draft,
          COUNT(*) FILTER (WHERE status = 'pending_review') AS pending_review,
          COUNT(*) FILTER (WHERE status = 'published') AS published,
          COUNT(*) FILTER (WHERE status = 'suspended') AS suspended
        FROM public.provider_services
        WHERE store_id = s.id
      ) services ON TRUE
      WHERE p.profile_status IN ('pending_review', 'published', 'suspended')
         OR EXISTS (
           SELECT 1
           FROM public.provider_services provider_service
           WHERE provider_service.store_id = s.id
         )
      ORDER BY s.is_active DESC, p.updated_at DESC NULLS LAST, s.name ASC
    `);

    const canonical = await pool.query(`
      SELECT p.id AS provider_id, p.provider_type, p.display_name, p.status AS provider_status,
             p.legacy_store_id, p.created_at, pp.profile_status, pp.short_description,
             COALESCE(categories.items, '[]'::json) AS service_categories,
             COALESCE(services.total, 0)::integer AS services_total,
             COALESCE(services.draft, 0)::integer AS services_draft,
             COALESCE(services.pending_review, 0)::integer AS services_pending_review,
             COALESCE(services.published, 0)::integer AS services_published,
             COALESCE(services.suspended, 0)::integer AS services_suspended
      FROM public.providers p
      LEFT JOIN public.provider_profiles pp ON pp.provider_id = p.id
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
          'slug', c.slug, 'name', c.name, 'participation_status', pc.participation_status
        ) ORDER BY c.sort_order, c.name) AS items
        FROM public.provider_service_taxonomy_categories pc
        JOIN public.service_taxonomy_categories c ON c.slug = pc.category_slug
        WHERE pc.provider_id = p.id
      ) categories ON TRUE
      LEFT JOIN LATERAL (
        SELECT COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status = 'draft') AS draft,
          COUNT(*) FILTER (WHERE status = 'pending_review') AS pending_review,
          COUNT(*) FILTER (WHERE status = 'published') AS published,
          COUNT(*) FILTER (WHERE status = 'suspended') AS suspended
        FROM public.provider_services WHERE provider_id = p.id
      ) services ON TRUE
      ORDER BY p.created_at DESC
    `);
    const requestPolicy = await pool.query(
      `SELECT id, is_active, request_expiry_minutes, guest_retention_days,
              max_offer_rounds, updated_at
       FROM public.service_request_policies WHERE id = 1`,
    );
    const commissionPolicies = await pool.query(
      `SELECT p.id, p.policy_name, p.commission_basis_points, p.effective_from,
              p.effective_until, p.is_active,
              EXISTS (SELECT 1 FROM public.provider_commission_policy_approvals a
                      WHERE a.policy_id=p.id AND a.approval_status='approved') AS is_approved
       FROM public.provider_commission_policies p
       ORDER BY p.effective_from DESC LIMIT 10`,
    );
    return json({
      providers: result.rows,
      canonicalProviders: canonical.rows,
      serviceRequestPolicy: requestPolicy.rows[0] || null,
      commissionPolicies: commissionPolicies.rows,
    });
  } catch (error) {
    console.error('[admin-provider-network] listing failed', {
      code: error?.code || null,
      message: error?.message || 'Unknown database error',
    });
    return json({ error: 'Unable to load the service network.' }, 500);
  }
}
