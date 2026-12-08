BEGIN;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by_admin_id UUID,
  ADD COLUMN IF NOT EXISTS archived_by_email TEXT,
  ADD COLUMN IF NOT EXISTS archive_reason TEXT;

DO $archive_check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND conname = 'orders_archive_metadata_consistent'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_archive_metadata_consistent
      CHECK (
        (archived_at IS NULL AND archive_reason IS NULL)
        OR
        (archived_at IS NOT NULL AND archive_reason IS NOT NULL)
      );
  END IF;
END;
$archive_check$;

CREATE INDEX IF NOT EXISTS orders_active_created_idx
  ON public.orders(created_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX IF NOT EXISTS orders_archived_created_idx
  ON public.orders(archived_at DESC)
  WHERE archived_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.capture_order_archive_activity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
DECLARE
  actor_email TEXT;
BEGIN
  IF OLD.archived_at IS NULL AND NEW.archived_at IS NOT NULL THEN
    actor_email := COALESCE(
      NULLIF(current_setting('app.actor_email', true), ''),
      NULLIF(NEW.archived_by_email, '')
    );

    INSERT INTO public.admin_activity_log (
      event_type,
      entity_type,
      entity_id,
      description,
      actor_email,
      metadata
    )
    VALUES (
      'order.archived',
      'order',
      NEW.id,
      format('Order %s was archived.', NEW.order_number),
      actor_email,
      jsonb_build_object(
        'storefront', NEW.storefront,
        'order_number', NEW.order_number,
        'status', NEW.status,
        'archived_at', NEW.archived_at,
        'archive_reason', NEW.archive_reason
      )
    );
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS orders_archive_activity ON public.orders;
CREATE TRIGGER orders_archive_activity
  AFTER UPDATE OF archived_at ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.capture_order_archive_activity();

REVOKE ALL ON FUNCTION public.capture_order_archive_activity()
  FROM PUBLIC, anon, authenticated;

COMMENT ON COLUMN public.orders.archived_at IS
  'Soft-archive timestamp. Archived order and item history is retained.';
COMMENT ON COLUMN public.orders.archived_by_admin_id IS
  'Administrator UUID that archived the order; retained as an audit snapshot.';
COMMENT ON COLUMN public.orders.archived_by_email IS
  'Administrator email snapshot at the time of archive.';
COMMENT ON COLUMN public.orders.archive_reason IS
  'Controlled reason code for archiving; not free-form customer data.';

COMMIT;
