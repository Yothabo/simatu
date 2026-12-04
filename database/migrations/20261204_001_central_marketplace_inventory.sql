BEGIN;

-- Central stock belongs to Simatu marketplace products, not legacy stores.
ALTER TABLE public.marketplace_product_variants
  ADD CONSTRAINT marketplace_product_variants_id_product_unique
  UNIQUE (id, marketplace_product_id);

CREATE TABLE public.marketplace_inventory_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_product_id UUID NOT NULL
    REFERENCES public.marketplace_products(id) ON DELETE RESTRICT,
  marketplace_variant_id UUID,
  on_hand_quantity INTEGER NOT NULL DEFAULT 0 CHECK (on_hand_quantity >= 0),
  reserved_quantity INTEGER NOT NULL DEFAULT 0 CHECK (
    reserved_quantity >= 0 AND reserved_quantity <= on_hand_quantity
  ),
  is_initialized BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_inventory_balance_variant_product_fkey
    FOREIGN KEY (marketplace_variant_id, marketplace_product_id)
    REFERENCES public.marketplace_product_variants(id, marketplace_product_id)
    ON DELETE RESTRICT
);

CREATE UNIQUE INDEX marketplace_inventory_balance_product_unique
  ON public.marketplace_inventory_balances(marketplace_product_id)
  WHERE marketplace_variant_id IS NULL;
CREATE UNIQUE INDEX marketplace_inventory_balance_variant_unique
  ON public.marketplace_inventory_balances(marketplace_variant_id)
  WHERE marketplace_variant_id IS NOT NULL;
CREATE INDEX marketplace_inventory_balance_product_idx
  ON public.marketplace_inventory_balances(marketplace_product_id);

CREATE TABLE public.marketplace_inventory_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL
    REFERENCES public.marketplace_orders(id) ON DELETE RESTRICT,
  order_item_id UUID NOT NULL UNIQUE
    REFERENCES public.marketplace_order_items(id) ON DELETE RESTRICT,
  marketplace_product_id UUID NOT NULL
    REFERENCES public.marketplace_products(id) ON DELETE RESTRICT,
  marketplace_variant_id UUID,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  status TEXT NOT NULL DEFAULT 'reserved'
    CHECK (status IN ('reserved','committed','released')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_inventory_reservation_variant_product_fkey
    FOREIGN KEY (marketplace_variant_id, marketplace_product_id)
    REFERENCES public.marketplace_product_variants(id, marketplace_product_id)
    ON DELETE RESTRICT
);
CREATE INDEX marketplace_inventory_reservations_order_idx
  ON public.marketplace_inventory_reservations(order_id, status);

CREATE TABLE public.marketplace_inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_product_id UUID NOT NULL
    REFERENCES public.marketplace_products(id) ON DELETE RESTRICT,
  marketplace_variant_id UUID,
  movement_type TEXT NOT NULL CHECK (movement_type IN (
    'opening_stock','replenishment','adjustment_increase',
    'adjustment_decrease','reservation','fulfilment','reservation_release'
  )),
  quantity_delta INTEGER NOT NULL,
  reserved_delta INTEGER NOT NULL DEFAULT 0,
  source_type TEXT NOT NULL CHECK (source_type IN ('admin','order')),
  source_id UUID,
  reason TEXT,
  actor_id UUID,
  actor_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT marketplace_inventory_movement_variant_product_fkey
    FOREIGN KEY (marketplace_variant_id, marketplace_product_id)
    REFERENCES public.marketplace_product_variants(id, marketplace_product_id)
    ON DELETE RESTRICT,
  CONSTRAINT marketplace_inventory_movement_delta_valid
    CHECK (quantity_delta <> 0 OR reserved_delta <> 0),
  CONSTRAINT marketplace_inventory_movement_reason_valid
    CHECK (reason IS NULL OR length(reason) <= 500)
);
CREATE INDEX marketplace_inventory_movements_product_created_idx
  ON public.marketplace_inventory_movements(marketplace_product_id, created_at DESC);
CREATE INDEX marketplace_inventory_movements_variant_created_idx
  ON public.marketplace_inventory_movements(marketplace_variant_id, created_at DESC)
  WHERE marketplace_variant_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.reject_marketplace_inventory_movement_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $function$
BEGIN
  RAISE EXCEPTION 'Marketplace inventory movements are append-only.'
    USING ERRCODE = '23514';
END;
$function$;
CREATE TRIGGER marketplace_inventory_movements_append_only
  BEFORE UPDATE OR DELETE ON public.marketplace_inventory_movements
  FOR EACH ROW EXECUTE FUNCTION public.reject_marketplace_inventory_movement_mutation();

ALTER TABLE public.marketplace_inventory_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_inventory_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_inventory_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.marketplace_inventory_balances FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.marketplace_inventory_reservations FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.marketplace_inventory_movements FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_marketplace_inventory_movement_mutation() FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.marketplace_inventory_balances IS
  'Central Simatu marketplace stock, tracked per product or per product variant.';
COMMENT ON TABLE public.marketplace_inventory_reservations IS
  'Order-line stock reservations; a reservation is committed on payment or released on failure/cancellation.';
COMMENT ON TABLE public.marketplace_inventory_movements IS
  'Append-only stock and reservation movement ledger for the central marketplace catalogue.';

COMMIT;
