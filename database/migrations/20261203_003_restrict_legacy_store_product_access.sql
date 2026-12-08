BEGIN;

-- Legacy store-owned products remain a compatibility boundary while their
-- consumers are migrated. They must not be queried or mutated directly by
-- browser roles; public reads go through the allowlisted server API.
REVOKE ALL PRIVILEGES ON TABLE public.products
  FROM PUBLIC, anon, authenticated;

COMMENT ON TABLE public.products IS
  'Legacy store-associated product records retained only for controlled compatibility and migration. Current product sales belong to public.marketplace_products; browser roles have no direct table privileges.';

COMMIT;
