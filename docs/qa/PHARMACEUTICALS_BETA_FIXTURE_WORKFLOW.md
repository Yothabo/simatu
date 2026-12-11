# Pharmaceuticals Beta fixture workflow

This workflow creates a complete, synthetic Pharmaceuticals catalogue for Beta discovery and order-flow testing. It does not write to the database during generation.

## Safety boundary

- The generator requires explicit Beta fixture and simulated-payment environment flags.
- It refuses to run in Vercel or Netlify Production contexts.
- Generated products and orders use `is_test_data = true` and the `marketplace-payment-simulation` batch.
- Production product discovery excludes test products. Simulated checkout is disabled in production.
- Pharmaceutical regulatory attributes remain `not_assessed` / `not_reviewed`; no product is represented as verified or approved for sale.
- The generated SQL has a second explicit psql guard and will not run without `-v marketplace_fixture_mode=true`.

## Required local environment

Set these in the local `.env` file:

```env
MARKETPLACE_ENVIRONMENT=beta
MARKETPLACE_BETA_FIXTURES_ENABLED=true
MARKETPLACE_PAYMENT_PROVIDER=simulated
MARKETPLACE_ALLOW_SIMULATED_PAYMENTS=true
MARKETPLACE_PAYMENT_TEST_BATCH_ID=marketplace-payment-simulation
UNSPLASH_ACCESS_KEY=your_unsplash_access_key
```

The generator also requires `SUPABASE_DB_URL`. It uses this connection for read-only catalogue inspection. Apply the taxonomy and image-credit migrations first; the taxonomy migration restores the accepted 15 subcategories.

## Pharmaceuticals subcategories

The restored taxonomy contains all 15 accepted subcategories:

1. Skin Care & Dermatology
2. Pain & Fever Relief
3. Cough, Cold & Flu
4. Digestive & Gut Health
5. Vitamins, Minerals & Supplements
6. Oral & Dental Care
7. Ear & Eye Care
8. Hair & Scalp Treatments
9. First Aid & Wound Care
10. Patches, Pads & Protective Care
11. Women’s Health & Feminine Care
12. Baby & Children’s Health
13. Smoking Cessation
14. Medical Devices & Monitoring
15. Prescription & Chronic Medication

## Generate the SQL

From the repository root:

```bash
npm run fixtures:pharmaceuticals:generate
```

The generator:

- Checks all published Pharmaceuticals subcategories against the fixture catalogue.
- Preserves existing synthetic Pharmaceuticals products and fills each published subcategory to at least 15 products.
- Assigns a globally unique Unsplash photo to each fixture product and records photographer attribution.
- Generates deterministic historical order records, product impressions/clicks/saves/purchases, and stock movement history.
- Writes `database/fixtures/pharmaceuticals-beta-generated.sql`.
- Does not execute the generated SQL or mutate the database.

The Unsplash response cache is written to `.unsplash-pharmaceuticals-cache.json`. Increase `UNSPLASH_PHARMACY_MAX_PAGES` to 3 if the API does not return enough unique photos.

## Apply to the intended Supabase project

First verify that `SUPABASE_DB_URL` points to the intended Beta/shared Supabase project. The following commands perform database writes; do not run them against an unintended project.

```bash
set -a && . ./.env && set +a
psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -f database/migrations/20261210_002_marketplace_product_image_credits.sql
psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -f database/migrations/20261210_003_pharmaceuticals_restore_15_subcategories.sql
npm run fixtures:pharmaceuticals:generate
psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -v marketplace_fixture_mode=true -f database/fixtures/pharmaceuticals-beta-generated.sql
```

The generated SQL is idempotent for its deterministic product SKUs, order numbers, event session keys, and inventory movement reasons. It does not modify non-fixture catalogue rows and aborts if any non-fixture Pharmaceuticals product is found, preventing the synthetic catalogue from being mixed with real listings.

## Expected discovery behaviour

Each published Pharmaceuticals subcategory has at least 15 fixture products, with distinct product images and deliberately different historical signals:

- **Featured:** editorially featured products.
- **Trending:** recent sales and engagement exceed the preceding period.
- **Popular:** meaningful historical sales without a recent upward trend.
- **Recommended:** explicit recommendation signals plus historical engagement.
- **New arrivals:** recent product creation dates without overlap with the other curated rails.
- **All products:** the complete subcategory catalogue.

Curated rails do not repeat a product across sections. The All products rail is intentionally exhaustive and includes products already shown in curated rails. Empty rails are hidden; a subcategory with no products shows one shared empty state.

## SIM-014 parent/variant QA fixture

The SIM-014 variant model has a separate, deliberately non-saleable QA fixture. It is not part of the 207-product `marketplace-payment-simulation` batch and uses its own `sim-014-variant-model-qa` batch ID.

The fixture creates:

- One synthetic parent product with product-level brand, strength, dosage form, identity and regulatory review attributes.
- Two stable purchasable variants: 20 tablets and 50 tablets. Package size is variant-defining; strength remains on the parent.
- Independent initialized stock balances for each variant.
- A pending/unpaid order with a two-unit reservation for the 20-tablet variant.
- A confirmed/paid order with a committed one-unit reservation for the 50-tablet variant.
- Simulated payment attempts and inventory movement history. No real payment, medicine or sale is involved.

Count-based package units are governed by migration `20261211_005_marketplace_package_size_count_units.sql`; the definition continues to allow existing volume and weight units.

After the base screen fixtures are applied, seed the SIM-014 fixture separately:

```bash
set -a && . ./.env && set +a
psql "$SUPABASE_DB_URL" -X -v ON_ERROR_STOP=1 -f database/fixtures/sim-014-variant-model-qa.sql
```

The script is re-runnable. It skips existing variant SKUs before the duplicate-option trigger, preserves existing stock/order history, and uses the isolated batch ID. The parent is explicitly marked as a test fixture and `not_for_sale`; do not change that review state to make it publicly purchasable.

## Local verification

After applying the fixtures, start the local app with the Beta environment flags and verify product discovery, simulated checkout, order history, inventory movements, and admin analytics. Run the focused unit tests and then the full build/test workflow before considering the dataset ready.
