BEGIN;

-- Browser clients use the authenticated Netlify APIs. They must not receive
-- direct write, delete, or TRUNCATE privileges on administrative or order data.
REVOKE ALL PRIVILEGES ON TABLE public.admins
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admins TO authenticated;

REVOKE ALL PRIVILEGES ON TABLE public.orders, public.order_items, public.products
  FROM PUBLIC, anon, authenticated;

-- Keep the legacy tables behind trusted server APIs. If authenticated table
-- access is intentionally reintroduced later, RLS still limits administrators
-- to their own tenant, while super administrators retain platform scope.
DROP POLICY IF EXISTS "Public read access" ON public.products;
DROP POLICY IF EXISTS "Admins can read legacy products" ON public.products;
DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
DROP POLICY IF EXISTS "Admins can update products" ON public.products;
DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
DROP POLICY IF EXISTS "Admins can insert legacy products" ON public.products;
DROP POLICY IF EXISTS "Admins can update legacy products" ON public.products;
DROP POLICY IF EXISTS "Admins can delete legacy products" ON public.products;

CREATE POLICY "Admins can read legacy products"
  ON public.products
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = products.store_id)
        )
    )
  );

CREATE POLICY "Admins can insert legacy products"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = products.store_id)
        )
    )
  );

CREATE POLICY "Admins can update legacy products"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = products.store_id)
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = products.store_id)
        )
    )
  );

CREATE POLICY "Admins can delete legacy products"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = products.store_id)
        )
    )
  );

DROP POLICY IF EXISTS "Admins can read orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can insert orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can delete orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can read own tenant orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can insert own tenant orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can update own tenant orders" ON public.orders;
DROP POLICY IF EXISTS "Admins can delete own tenant orders" ON public.orders;

CREATE POLICY "Admins can read own tenant orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = orders.store_id)
        )
    )
  );

CREATE POLICY "Admins can insert own tenant orders"
  ON public.orders
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = orders.store_id)
        )
    )
  );

CREATE POLICY "Admins can update own tenant orders"
  ON public.orders
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = orders.store_id)
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = orders.store_id)
        )
    )
  );

CREATE POLICY "Admins can delete own tenant orders"
  ON public.orders
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND (
          a.role = 'super_admin'
          OR (a.role = 'store_admin' AND a.store_id = orders.store_id)
        )
    )
  );

-- The products bucket is intentionally public for image delivery, but uploads
-- and mutations must be restricted to active Simatu administrators.
DROP POLICY IF EXISTS "Admin upload access" ON storage.objects;
DROP POLICY IF EXISTS "Admin update access" ON storage.objects;
DROP POLICY IF EXISTS "Admin delete access" ON storage.objects;
DROP POLICY IF EXISTS "Active administrators may upload product media" ON storage.objects;
DROP POLICY IF EXISTS "Active administrators may update product media" ON storage.objects;
DROP POLICY IF EXISTS "Active administrators may delete product media" ON storage.objects;

CREATE POLICY "Active administrators may upload product media"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role IN ('super_admin', 'store_admin')
    )
  );

CREATE POLICY "Active administrators may update product media"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role IN ('super_admin', 'store_admin')
    )
  )
  WITH CHECK (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role IN ('super_admin', 'store_admin')
    )
  );

CREATE POLICY "Active administrators may delete product media"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'products'
    AND EXISTS (
      SELECT 1
      FROM public.admins a
      WHERE a.id = auth.uid()
        AND a.is_active IS TRUE
        AND a.role IN ('super_admin', 'store_admin')
    )
  );

COMMIT;
