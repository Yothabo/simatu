#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import { marketplaceDbSsl } from '../netlify/functions/_shared/marketplace-db-ssl.mjs';

const ROOT = process.cwd();
const OUTPUT = path.join(ROOT, 'database/fixtures/pharmaceuticals-beta-generated.sql');
const CACHE_PATH = path.join(ROOT, '.unsplash-pharmaceuticals-cache.json');
const BATCH_ID = readEnv('MARKETPLACE_PAYMENT_TEST_BATCH_ID') || 'marketplace-payment-simulation';
const PAGE_COUNT = Math.max(1, Math.min(3, Number(readEnv('UNSPLASH_PHARMACY_MAX_PAGES') || 3)));
const DISCLAIMER = 'Synthetic Beta QA fixture only. Regulatory status and product specifications are intentionally unverified; not for real-world sale or fulfilment.';

const CATALOGUE = {
  'skin-care-dermatology': { query: 'skincare cleanser moisturiser sunscreen cosmetic product packaging photography', products: [
    ['Gentle Facial Cleanser 150ml',79],['Daily Body Moisturiser 400ml',99],['Sensitive Skin Body Wash 500ml',89],['Hydrating Face Cream 50ml',119],['Micellar Cleansing Water 200ml',89],['Barrier Care Body Cream 200ml',109],['Gentle Cleansing Bar 100g',39],['Daily Hand Repair Cream 75ml',59],['Lip Care Balm 4g',35],['After-Sun Cooling Gel 150ml',79],['Facial Toner 100ml',69],['Body Care Lotion 250ml',75],
    ['Fragrance-Free Face Wash 200ml',85],
    ['SPF 30 Daily Face Lotion 50ml',139],
    ['Overnight Hand Moisture Mask 75ml',69],
  ]},
  'pain-fever-relief': { query: 'hot cold therapy gel pack braces support wraps healthcare product photography', fallbackQueries: [
    'medical wrist knee ankle support braces compression bandage product photography',
    'reusable hot cold gel pack heat wrap therapy products photography',
    'first aid medical support supplies splints bandages healthcare accessories',
  ], products: [
    ['Reusable Hot and Cold Gel Pack',89],['Microwave Heat Wrap',159],['Adjustable Wrist Support',129],['Neoprene Knee Support',149],['Elastic Crepe Bandage 7.5cm',39],['Reusable Instant Cold Pack',69],['Neck and Shoulder Heat Pad',189],['Compression Ankle Support',119],['Soft Cervical Support Pillow',229],['Sports Recovery Massage Roller',99],['Finger Splint Support',79],['Reusable Cooling Eye Mask',59],
    ['Adjustable Thumb Support',89],
    ['Padded Elbow Support Sleeve',119],
    ['Soft Gel Heel Cushion Pair',79],
  ]},
  'cold-flu-allergy': { query: 'nasal care humidifier thermometer steam inhaler healthcare product photography', products: [
    ['Saline Nasal Rinse Bottle Kit',89],['Contactless Forehead Thermometer',99],['Personal Steam Inhaler',249],['Compact Room Humidifier',399],['Child Nasal Aspirator',129],['Reusable Warm Compress',69],['Humidifier Replacement Filter Set',119],['Disposable Face Masks 10 Pack',49],['Pocket Tissue Pack 6 Pack',35],['Thermometer Probe Covers 20 Pack',39],['Humidifier Cleaning Brush',45],['Nasal Care Travel Kit',79],
    ['Portable Nasal Humidifier',329],
    ['Replacement Steam Inhaler Cup',59],
    ['Reusable Forehead Thermometer Sleeve',29],
  ]},
  'digestive-gut-health': { query: 'wellness hydration water bottle meal prep health product photography', products: [
    ['Weekly Pill Organiser',59],['Stainless Steel Water Bottle 750ml',149],['Hydration Bottle with Time Markers',119],['Digital Kitchen Scale',199],['Food and Wellness Journal',89],['Travel Pill Case',39],['Reusable Hot Water Bottle',99],['Meal Prep Container Set',129],['Measuring Cup Set',59],['Insulated Hydration Flask',179],['Compact Tablet Storage Case',49],['Reusable Warm Therapy Wrap',109],
    ['Digital Food Portion Scale',179],
    ['Reusable Digestive Heat Belt',129],
    ['Water Intake Tracker Bottle 1L',139],
  ]},
  'vitamins-supplements': { query: 'vitamin supplement bottle capsule packaging wellness product photography', products: [
    ['Vitamin C Capsules 30s',89],['Daily Multivitamin Tablets 30s',119],['Vitamin D Capsules 30s',99],['Magnesium Tablets 30s',109],['Zinc Tablets 30s',79],['Calcium Tablets 30s',99],['B-Complex Capsules 30s',109],['Omega Oil Capsules 30s',139],['Electrolyte Sachet Pack',89],['Vitamin B12 Tablets 30s',99],['Iron Tablets 30s',89],['Probiotic Capsules 30s',149],
    ['Vitamin C Effervescent Tablets 10s',69],
    ['Daily Mineral Supplement Sachets 10s',99],
    ['Child-Resistant Supplement Storage Case',49],
  ]},
  'oral-dental-care': { query: 'toothbrush toothpaste dental floss oral hygiene product photography', products: [
    ['Soft Bristle Toothbrush',29],['Fluoride Toothpaste 100ml',39],['Mint Dental Floss 50m',35],['Interdental Brush Set',49],['Tongue Cleaning Brush',39],['Travel Dental Care Kit',69],['Electric Toothbrush Replacement Heads',119],['Kids Toothbrush 2 Pack',45],['Retainer Storage Case',49],['Water Flosser Travel Kit',299],['Denture Storage Cup',39],['Mouth Care Travel Bottle Set',59],
    ['Sensitive Teeth Toothpaste 75ml',45],
    ['Stainless Steel Tongue Scraper',39],
    ['Denture Cleaning Brush',35],
  ]},
  'ear-eye-care': { query: 'eyeglasses lens cleaning kit ear plugs eye care accessories product photography', products: [
    ['Lens Cleaning Kit',59],['Microfibre Glasses Cloth 3 Pack',35],['Reusable Sleep Eye Mask',49],['Soft Foam Ear Plugs 6 Pack',39],['Contact Lens Storage Case',29],['Protective Safety Glasses',79],['Screen Comfort Glasses',149],['Reusable Warm Eye Compress',69],['Ear Care Travel Case',39],['Eyeglass Repair Kit',49],['Lens Spray Cleaner 60ml',45],['Silicone Swimming Ear Plugs',59],
    ['Anti-Fog Lens Cleaning Spray 100ml',59],
    ['Adjustable Reading Glasses Case',49],
    ['Reusable Eye Cooling Pad',65],
  ]},
  'hair-scalp-treatments': { query: 'shampoo conditioner hair oil scalp brush haircare product photography', products: [
    ['Gentle Daily Shampoo 400ml',69],['Moisture Conditioner 400ml',69],['Silicone Scalp Massage Brush',49],['Hair and Scalp Oil 100ml',89],['Deep Conditioning Hair Mask 250ml',99],['Wide Tooth Detangling Comb',35],['Hair Care Serum 50ml',119],['Microfibre Hair Towel',79],['Scalp Treatment Applicator',39],['Protective Satin Hair Cap',59],['Gentle Baby Shampoo 200ml',59],['Hair Brush Cleaning Tool',45],
    ['Gentle Scalp Shampoo 250ml',59],
    ['Leave-In Conditioner Spray 150ml',79],
    ['Wide-Tooth Shower Comb',29],
  ]},
  'first-aid-wound-care': { query: 'first aid kit gauze bandage medical dressing supplies product photography', products: [
    ['Compact First Aid Kit',149],['Sterile Gauze Pads 10 Pack',49],['Adhesive Dressing Strips 30 Pack',39],['Crepe Bandage 10cm',45],['Medical Adhesive Tape 2.5cm',29],['Nitrile Examination Gloves 10 Pack',59],['Bandage Scissors',49],['Instant Cold Pack',69],['Finger Dressing Pack',39],['Reusable Elastic Support Bandage',59],['First Aid Storage Pouch',79],['Sterile Dressing Pad Set',55],
    ['Sterile Cotton Wool Roll 100g',39],
    ['Triangular Support Bandage',35],
    ['First Aid Refill Pack',89],
  ]},

  'womens-reproductive-health': { query: 'feminine hygiene menstrual care sanitary products product photography', products: [
    ['Sanitary Pads Regular 10 Pack',49],['Reusable Menstrual Cup',129],['Period Care Heat Wrap',99],['Reusable Period Underwear',179],['Breast Pads 30 Pack',69],['Maternity Pads 10 Pack',59],['Reusable Nursing Pads 6 Pack',89],['Intimate Care Wash 200ml',69],['Menstrual Storage Pouch',39],['Hot and Cold Comfort Pack',79],['Demo Pregnancy Test Kit',89],['Demo Ovulation Test Kit',119],
    ['Menstrual Heat Therapy Belt',149],
    ['Reusable Breast Milk Storage Bags 10 Pack',79],
    ['Period Care Storage Case',45],
  ]},
  'baby-childrens-health': { query: 'baby care lotion shampoo wipes thermometer products photography', products: [
    ['Gentle Baby Wash 200ml',59],['Baby Moisturising Lotion 200ml',69],['Baby Care Barrier Cream 100ml',79],['Baby Wipes 80 Pack',45],['Baby Nasal Aspirator',99],['Digital Baby Thermometer',119],['Baby Grooming Kit',89],['Bottle Cleaning Brush Set',49],['Baby Feeding Bottle 250ml',69],['Baby Care Travel Kit',99],['Soft Teething Ring',39],['Nappy Organiser Pouch',89],
    ['Baby Bath Thermometer',79],
    ['Soft Baby Nail Care Set',59],
    ['Foldable Baby Changing Mat',129],
  ]},
  'smoking-cessation': { query: 'wellness journal habit tracker stress relief breathing exercise product photography', products: [
    ['Quit Journey Journal',79],['Daily Habit Tracker',59],['Stress Relief Grip Ball',39],['Breathing Exercise Trainer',149],['Pocket Mindfulness Cards',69],['Reusable Water Bottle 500ml',89],['Hand Grip Strength Trainer',79],['Sleep Support Eye Mask',49],['Pocket Activity Timer',59],['Desk Focus Fidget Set',69],['Wellness Goal Planner',89],['Calm Routine Card Set',55],
    ['Quit Smoking Progress Planner',69],
    ['Stress Management Workbook',89],
    ['Portable Calm Routine Timer',99],
  ]},
  'medical-devices-diagnostics': { query: 'digital thermometer blood pressure monitor pulse oximeter medical device product photography', products: [
    ['Digital Thermometer',119],['Blood Pressure Monitor',499],['Pulse Oximeter',299],['Digital Glucose Meter',349],['Digital Bathroom Scale',249],['Compact Nebuliser',599],['Peak Flow Meter',229],['Medical Device Storage Case',99],['Stethoscope',249],['Diagnostic Penlight',69],['Thermometer Protective Case',39],['Medical Equipment Carry Bag',129],
    ['Digital Oral Thermometer',129],
    ['Wrist Blood Pressure Monitor',549],
    ['Pulse Oximeter Carry Case',69],
  ]},

};

const INVOICE_DATE = '2026-12-02';
const INVOICE_NUMBER = '209181930';
const INVOICE_PRODUCTS = [
  { category: 'skin-care-dermatology', code: '443600', brand: 'OXY', name: 'OXY DAILY MOIST SPF15 100ML', unitPrice: 59.09, quantitySupplied: 60 },
  { category: 'skin-care-dermatology', code: '9465200', brand: 'OXY', name: 'OXY 5 LOTION 25g', unitPrice: 76.03, quantitySupplied: 60 },
  { category: 'skin-care-dermatology', code: 'BI030b', brand: 'BIO OIL', name: 'BIO OIL 60ml', unitPrice: 91.53, quantitySupplied: 60 },
  { category: 'skin-care-dermatology', code: 'FR54', brand: 'BIO OIL', name: 'BIO OIL 25ml', unitPrice: 48.48, quantitySupplied: 60 },
  { category: 'ear-eye-care', code: 'XP101522', brand: 'WAXSOL', name: 'WAXSOL NF Drops Ear 10ml**', unitPrice: 93.78, quantitySupplied: 24 },
  { category: 'smoking-cessation', code: '11273301', brand: 'INCORITTE', name: 'INCORITTE GUM F/FRUIT 30.2M', unitPrice: 128.86, quantitySupplied: 18 },
  { category: 'digestive-gut-health', code: 'XP100102', brand: 'ANUSOL', name: 'ANUSOL OINT 25G', unitPrice: 98.43, quantitySupplied: 60 },
  { category: 'digestive-gut-health', code: 'XP100103', brand: 'ANUSOL', name: 'ANUSOL SUPPS 12', unitPrice: 105.61, quantitySupplied: 60 },
  { category: 'oral-dental-care', code: '145693', brand: 'TEEJEL', name: 'TEEJEL 10G Singles', unitPrice: 46.95, quantitySupplied: 24 },
  { category: 'skin-care-dermatology', code: 'OXY02', brand: 'OXY', name: 'OXY 10 % NIACINAMIDE SERUM', unitPrice: 96.95, quantitySupplied: 24 },
  { category: 'skin-care-dermatology', code: '1000002', brand: 'OXY', name: 'OXY PRO 10% VITAMIN C SERUM', unitPrice: 166.01, quantitySupplied: 60 },
  { category: 'hair-scalp-treatments', code: 'XP101260', brand: 'SELSUN', name: 'SELSUN 2.5% Yellow Shampoo', unitPrice: 75.23, quantitySupplied: 18 },
];
const invoiceSku = (code) => 'SIM-PHARM-INVOICE-' + code.toUpperCase().replace(/[^A-Z0-9]+/g, '-');
const invoiceBySku = new Map(INVOICE_PRODUCTS.map((item) => [invoiceSku(item.code), item]));
if (INVOICE_PRODUCTS.length !== 12
  || new Set(INVOICE_PRODUCTS.map((item) => item.code.toUpperCase())).size !== 12
  || INVOICE_PRODUCTS.some((item) => !CATALOGUE[item.category] || !Number.isFinite(item.unitPrice)
    || item.unitPrice <= 0 || !Number.isInteger(item.quantitySupplied) || item.quantitySupplied <= 0)) {
  throw new Error('Invoice-derived pharmacy product facts failed validation.');
}

for (const [key, expected] of Object.entries({
  MARKETPLACE_ENVIRONMENT: 'testing',
  MARKETPLACE_TEST_FIXTURES_ENABLED: 'true',
  MARKETPLACE_PAYMENT_PROVIDER: 'simulated',
  MARKETPLACE_ALLOW_SIMULATED_PAYMENTS: 'true',
})) {
  if (readEnv(key) !== expected) throw new Error(key + ' must be ' + expected + '.');
}
if (readEnv('VERCEL_ENV') === 'production' || readEnv('CONTEXT') === 'production') {
  throw new Error('Refusing to generate test fixtures from a production runtime.');
}
const databaseUrl = readEnv('SUPABASE_DB_URL');
const unsplashKey = readEnv('UNSPLASH_ACCESS_KEY') || readEnv('VITE_UNSPLASH_ACCESS_KEY');
if (!databaseUrl) throw new Error('SUPABASE_DB_URL is required for read-only catalogue inspection.');
if (!unsplashKey) throw new Error('UNSPLASH_ACCESS_KEY or VITE_UNSPLASH_ACCESS_KEY is required.');

const pool = new Pool({ connectionString: databaseUrl, ssl: marketplaceDbSsl(), max: 1, connectionTimeoutMillis: 10000 });
try {
  const subcategoriesResult = await pool.query([
    'SELECT s.id,s.slug,s.name FROM public.marketplace_subcategories s',
    'JOIN public.marketplace_categories c ON c.id=s.marketplace_category_id',
    "WHERE c.slug='pharmaceuticals' AND c.is_active IS TRUE AND c.publication_status='published'",
    "AND s.is_active IS TRUE AND s.publication_status='published' ORDER BY s.sort_order,s.name",
  ].join('\n'));
  const customersResult = await pool.query(
    'SELECT display_name,email,phone FROM public.marketplace_test_customers WHERE is_test_data IS TRUE AND test_batch_id=$1 ORDER BY email',
    [BATCH_ID],
  );
  const customers = customersResult.rows;
  if (customers.length < 12 || customers.some((customer) => !String(customer.email || '').toLowerCase().endsWith('@example.invalid'))) {
    throw new Error('At least 12 reserved example.invalid Beta test customers are required for this fixture batch.');
  }
  if (new Set(customers.map((customer) => String(customer.email).toLowerCase())).size !== customers.length) {
    throw new Error('Synthetic customer emails are not unique.');
  }

  const productsResult = await pool.query([
    'SELECT p.sku,p.name,p.description,p.price::text,p.supplier_cost::text,s.slug AS subcategory_slug',
    'FROM public.marketplace_products p JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id',
    'JOIN public.marketplace_subcategories s ON s.id=p.marketplace_subcategory_id',
    "WHERE c.slug='pharmaceuticals' AND (p.test_batch_id LIKE 'pharmacy-live-test-%'",
    "OR p.test_batch_id=$1)",
    'ORDER BY s.sort_order,p.sku',
  ].join('\n'), [BATCH_ID]);
  const nonFixtureResult = await pool.query([
    'SELECT COUNT(*)::int AS count FROM public.marketplace_products p',
    'JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id',
    "WHERE c.slug='pharmaceuticals' AND p.test_batch_id IS DISTINCT FROM $1 AND COALESCE(p.test_batch_id,'') NOT LIKE 'pharmacy-live-test-%'",
  ].join('\n'), [BATCH_ID]);

  const subcategories = subcategoriesResult.rows;
  if (!subcategories.length) throw new Error('No published Pharmaceuticals subcategories were found.');
  const missing = subcategories.map((row) => row.slug).filter((slug) => !CATALOGUE[slug]);
  const extra = Object.keys(CATALOGUE).filter((slug) => !subcategories.some((row) => row.slug === slug));
  if (missing.length || extra.length) throw new Error('Fixture taxonomy mismatch. Missing: '
    + (missing.join(', ') || 'none') + '; unused: ' + (extra.join(', ') || 'none') + '.');
  if (nonFixtureResult.rows[0].count > 0) throw new Error('Found non-fixture Pharmaceuticals products; refusing to modify or mix real catalogue rows.');

  const existingBySubcategory = new Map();
  for (const product of productsResult.rows) {
    const rows = existingBySubcategory.get(product.subcategory_slug) || [];
    rows.push(product);
    existingBySubcategory.set(product.subcategory_slug, rows);
  }

  const targets = [];
  for (const subcategory of subcategories) {
    const existing = (existingBySubcategory.get(subcategory.slug) || []).slice().sort((a, b) => a.sku.localeCompare(b.sku));
    const existingSkus = new Set(existing.map((product) => product.sku));
    const missingInvoiceProducts = INVOICE_PRODUCTS.filter((item) => item.category === subcategory.slug)
      .filter((item) => !existingSkus.has(invoiceSku(item.code)));
    const targetCount = Math.max(15, existing.length + missingInvoiceProducts.length);
    const rows = existing.map((product) => ({
      sku: product.sku,
      name: product.name,
      brand: 'Simatu QA',
      description: (product.description || '').trim(),
      price: Number(product.price),
      supplierCost: product.supplier_cost == null ? null : Number(product.supplier_cost),
      invoiceQuantity: invoiceBySku.get(product.sku)?.quantitySupplied ?? null,
      isNew: false,
    }));
    for (const item of missingInvoiceProducts) {
      const supplierCost = item.unitPrice;
      const demoCandidate = CATALOGUE[subcategory.slug].products.find((candidate) => Number.isFinite(Number(candidate[1])) && Number(candidate[1]) > 0);
      if (!demoCandidate) throw new Error('No synthetic QA display price is available for invoice product ' + item.code + '.');
      rows.push({
        sku: invoiceSku(item.code),
        name: item.name,
        brand: item.brand,
        description: 'Supplier invoice code ' + item.code + '; supplier unit cost R' + supplierCost.toFixed(2)
          + '; quantity supplied ' + item.quantitySupplied + '; invoice ' + INVOICE_NUMBER
          + ' dated ' + INVOICE_DATE + '. Display price is synthetic QA data, not a verified retail price. ' + DISCLAIMER,
        price: Number(demoCandidate[1]),
        supplierCost,
        invoiceQuantity: item.quantitySupplied,
        isNew: true,
      });
    }
    let candidateIndex = 0;
    while (rows.length < targetCount && candidateIndex < CATALOGUE[subcategory.slug].products.length) {
      const candidate = CATALOGUE[subcategory.slug].products[candidateIndex];
      const sku = 'SIM-PHARM-BETA-' + subcategory.slug.toUpperCase() + '-' + String(candidateIndex + 1).padStart(2, '0');
      if (!rows.some((row) => row.sku === sku)) rows.push({
        sku, name: 'Demo - ' + candidate[0], brand: 'Simatu QA', description: DISCLAIMER, price: Number(candidate[1]), supplierCost: null, invoiceQuantity: null, isNew: true,
      });
      candidateIndex += 1;
    }
    if (rows.length < targetCount) throw new Error('Insufficient product candidates for ' + subcategory.slug + '.');
    rows.forEach((row, index) => {
      const slot = index + 1;
      row.subcategorySlug = subcategory.slug;
      row.sortOrder = slot;
      row.createdDaysAgo = slot >= 13 && slot <= 15 ? 3 + slot - 13 : 45 + slot;
      row.isFeatured = slot >= 1 && slot <= 3;
      row.isRecommended = slot >= 10 && slot <= 12;
      row.slot = slot;
      if (!row.description.includes('Synthetic Beta QA fixture')) row.description = (row.description ? row.description + ' ' : '') + DISCLAIMER;
    });
    targets.push(...rows);
  }
  if (new Set(targets.map((row) => row.sku)).size !== targets.length) throw new Error('Product SKUs are not unique.');
  if (new Set(targets.map((row) => row.name.toLowerCase())).size !== targets.length) throw new Error('Product names are not unique.');

  const cache = loadCache();
  const usedPhotoIds = new Set();
  const usedPhotoUrls = new Set();
  for (const subcategory of subcategories) {
    const rows = targets.filter((row) => row.subcategorySlug === subcategory.slug);
    const photos = await loadUnsplashPhotos(subcategory.slug, unsplashKey, cache, usedPhotoIds, usedPhotoUrls, rows.length);
    const uniquePhotos = [...new Map(photos.map((photo) => [photo.id, photo])).values()];
    rows.forEach((row) => {
      const available = uniquePhotos
        .filter((photo) => !usedPhotoIds.has(photo.id) && !usedPhotoUrls.has(photo.url))
        .map((photo) => ({
          photo,
          score: scorePhoto(photo, row.name + ' ' + CATALOGUE[subcategory.slug].query),
        }))
        .sort((a, b) => b.score - a.score || a.photo.id.localeCompare(b.photo.id));
      if (!available.length) throw new Error('Not enough unique Unsplash photos for ' + subcategory.slug
        + '. Refresh the Unsplash cache or refine the category query and retry.');
      const photo = available[0].photo;
      usedPhotoIds.add(photo.id);
      usedPhotoUrls.add(photo.url);
      row.imageUrl = photo.url;
      row.photoId = photo.id;
      row.photographer = photo.photographer;
      row.photographerUrl = photo.photographerUrl;
      row.photoPageUrl = photo.photoPageUrl;
    });
  }
  saveCache(cache);

  const orderLines = [];
  let customerIndex = 0;
  for (const product of targets) {
    const periods = product.slot <= 3
      ? [{ key: 'delivered', daysAgo: 35, quantity: 1, status: 'delivered', paymentStatus: 'paid' }]
      : product.slot <= 6
        ? [
          { key: 'delivered', daysAgo: 35, quantity: 1, status: 'delivered', paymentStatus: 'paid' },
          { key: 'shipped', daysAgo: 10, quantity: 1, status: 'shipped', paymentStatus: 'paid' },
          { key: 'processing', daysAgo: 3, quantity: 2, status: 'processing', paymentStatus: 'paid' },
        ]
        : product.slot <= 9
          ? [
            { key: 'delivered', daysAgo: 35, quantity: 1, status: 'delivered', paymentStatus: 'paid' },
            { key: 'confirmed', daysAgo: 10, quantity: 3, status: 'confirmed', paymentStatus: 'paid' },
          ]
          : product.slot <= 12
            ? [{
              key: product.slot === 10 ? 'pending' : product.slot === 11 ? 'failed' : 'awaiting-payment',
              daysAgo: 2,
              quantity: 1,
              status: product.slot === 11 ? 'cancelled' : 'pending',
              paymentStatus: product.slot === 11 ? 'failed' : 'pending',
            }]
            : [];
    for (const period of periods) {
      customerIndex += 1;
      const digest = createHash('sha256').update(product.sku + ':' + period.key).digest('hex').slice(0, 20).toUpperCase();
      const customer = customers[(customerIndex - 1) % customers.length];
      const customerSlot = (customerIndex - 1) % customers.length + 1;
      orderLines.push({
        orderNumber: 'SIM-PHARM-QA-' + digest,
        sku: product.sku,
        quantity: period.quantity,
        daysAgo: period.daysAgo,
        customerName: customer.display_name,
        customerEmail: customer.email,
        customerPhone: customer.phone || '0000000' + String(customerSlot).padStart(3, '0'),
        status: period.status,
        paymentStatus: period.paymentStatus,
      });
    }
  }

  const events = [];
  const addEvent = (product, type, daysAgo, suffix) => events.push({
    eventType: type, sku: product.sku, daysAgo,
    sessionKey: 'beta-pharma-' + product.sku.toLowerCase() + '-' + type + '-' + suffix,
    eventValue: 0,
  });
  for (const product of targets) {
    addEvent(product, 'impression', 10, 'previous');
    addEvent(product, 'impression', 3, 'recent');
    if (product.slot >= 4 && product.slot <= 6) {
      addEvent(product, 'click', 10, 'previous');
      addEvent(product, 'click', 3, 'recent-a');
      addEvent(product, 'click', 2, 'recent-b');
      addEvent(product, 'save', 2, 'recent');
    } else if (product.slot >= 7 && product.slot <= 9) {
      addEvent(product, 'click', 10, 'previous');
      addEvent(product, 'save', 11, 'previous');
    } else if (product.slot >= 10 && product.slot <= 12) {
      addEvent(product, 'click', 10, 'previous-a');
      addEvent(product, 'click', 11, 'previous-b');
      addEvent(product, 'click', 12, 'previous-c');
      addEvent(product, 'save', 10, 'previous');
    }
  }

  const productRows = targets.map((row) => '(' + [
    sqlQuote(row.subcategorySlug), sqlQuote(row.sku), sqlQuote(row.name), sqlQuote(row.brand || 'Simatu QA'), sqlQuote(row.description),
    Number(row.price).toFixed(2), row.supplierCost == null ? 'NULL' : Number(row.supplierCost).toFixed(2),
    row.invoiceQuantity == null ? 'NULL' : String(row.invoiceQuantity), sqlQuote(row.imageUrl), sqlQuote(row.photoId), sqlQuote(row.photographer),
    sqlQuote(row.photographerUrl), sqlQuote(row.photoPageUrl), row.sortOrder, row.createdDaysAgo,
    row.isFeatured ? 'TRUE' : 'FALSE', row.isRecommended ? 'TRUE' : 'FALSE', row.isNew ? 'TRUE' : 'FALSE',
  ].join(', ') + ')').join(',\n');
  const orderRows = orderLines.map((row) => '(' + [
    sqlQuote(row.orderNumber), sqlQuote(row.sku), row.quantity, row.daysAgo, sqlQuote(row.customerName), sqlQuote(row.customerPhone), sqlQuote(row.customerEmail), sqlQuote(row.status), sqlQuote(row.paymentStatus),
  ].join(', ') + ')').join(',\n');
  const eventRows = events.map((row) => '(' + [
    sqlQuote(row.eventType), sqlQuote(row.sku), row.daysAgo, sqlQuote(row.sessionKey), '0',
  ].join(', ') + ')').join(',\n');

  const sql = buildSql(productRows, orderRows, eventRows, BATCH_ID, targets.length);
  fs.mkdirSync(path.dirname(OUTPUT), { recursive: true });
  fs.writeFileSync(OUTPUT, sql);
  console.log('Generated:', path.relative(ROOT, OUTPUT));
  console.log('Published subcategories:', subcategories.length);
  console.log('Products:', targets.length, '| unique photos:', usedPhotoIds.size);
  console.log('Historical orders:', orderLines.length, '| product events:', events.length);
  console.log('Batch:', BATCH_ID);
  console.log('Read-only generation complete. No database writes were performed.');
} finally {
  await pool.end();
}

function buildSql(productRows, orderRows, eventRows, batchId, expectedProducts) {
  const qBatch = sqlQuote(batchId);
  return [
    '\\if :{?marketplace_fixture_mode}', '\\else',
    '\\echo "ERROR: pass -v marketplace_fixture_mode=true to apply Beta fixtures."', '\\quit', '\\endif',
    '\\if :marketplace_fixture_mode', '\\else',
    '\\echo "ERROR: marketplace_fixture_mode must be true."', '\\quit', '\\endif',
    '',
    '-- Generated synthetic Beta-only Pharmaceuticals data. Not for real-world sale or fulfilment.',
    'BEGIN;', "SET LOCAL lock_timeout='10s';",
    "DO $$ BEGIN IF to_regclass('public.marketplace_product_image_credits') IS NULL THEN RAISE EXCEPTION 'Apply migration 20261210_002_marketplace_product_image_credits.sql first.'; END IF; END $$;",
    'CREATE TEMP TABLE _pharma_fixture_products (subcategory_slug text,sku text primary key,product_name text,brand text,description text,price numeric(12,2),supplier_cost numeric(12,2),invoice_quantity int,image_url text,photo_id text unique,photographer_name text,photographer_profile_url text,photo_page_url text,sort_order int,created_days_ago int,is_featured boolean,is_recommended boolean,is_new boolean) ON COMMIT DROP;',
    'INSERT INTO _pharma_fixture_products VALUES', productRows + ';',
    "DO $fixture$ DECLARE pharma_category_id UUID; BEGIN SELECT id INTO pharma_category_id FROM public.marketplace_categories WHERE slug='pharmaceuticals'; IF EXISTS (SELECT 1 FROM _pharma_fixture_products f JOIN public.marketplace_products p ON p.sku=f.sku WHERE p.marketplace_category_id<>pharma_category_id) THEN RAISE EXCEPTION 'A fixture SKU already belongs to a different category.'; END IF; IF EXISTS (SELECT 1 FROM _pharma_fixture_products f JOIN public.marketplace_products p ON p.sku=f.sku WHERE p.test_batch_id IS DISTINCT FROM " + qBatch + " AND COALESCE(p.test_batch_id,'') NOT LIKE 'pharmacy-live-test-%') THEN RAISE EXCEPTION 'A fixture SKU conflicts with a non-fixture product.'; END IF; END $fixture$;",
    '',
    'INSERT INTO public.marketplace_products AS existing (name,sku,description,price,supplier_cost,image_url,marketplace_category_id,marketplace_subcategory_id,is_active,marketplace_visible,sort_order,product_source,created_at,updated_at,is_featured,is_recommended,is_test_data,test_batch_id)',
    "SELECT f.product_name,f.sku,f.description,f.price,f.supplier_cost,f.image_url,c.id,s.id,TRUE,TRUE,f.sort_order,'platform',NOW()-make_interval(days=>f.created_days_ago),NOW(),f.is_featured,f.is_recommended,TRUE," + qBatch,
    "FROM _pharma_fixture_products f JOIN public.marketplace_categories c ON c.slug='pharmaceuticals' JOIN public.marketplace_subcategories s ON s.marketplace_category_id=c.id AND s.slug=f.subcategory_slug",
    'ON CONFLICT (sku) DO UPDATE SET name=EXCLUDED.name,description=EXCLUDED.description,price=EXCLUDED.price,supplier_cost=EXCLUDED.supplier_cost,image_url=EXCLUDED.image_url,marketplace_category_id=EXCLUDED.marketplace_category_id,marketplace_subcategory_id=EXCLUDED.marketplace_subcategory_id,is_active=TRUE,marketplace_visible=TRUE,sort_order=EXCLUDED.sort_order,product_source=\'platform\',created_at=EXCLUDED.created_at,updated_at=NOW(),is_featured=EXCLUDED.is_featured,is_recommended=EXCLUDED.is_recommended,is_test_data=TRUE,test_batch_id=EXCLUDED.test_batch_id',
    "WHERE existing.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals') AND (existing.test_batch_id LIKE 'pharmacy-live-test-%' OR existing.test_batch_id=" + qBatch + ');',
    '',
    'DELETE FROM public.marketplace_product_image_credits credits USING public.marketplace_products p WHERE credits.marketplace_product_id=p.id AND p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals');", 
    "INSERT INTO public.marketplace_product_image_credits (marketplace_product_id,provider,provider_photo_id,photographer_name,photographer_profile_url,photo_page_url) SELECT p.id,'unsplash',f.photo_id,f.photographer_name,f.photographer_profile_url,f.photo_page_url FROM _pharma_fixture_products f JOIN public.marketplace_products p ON p.sku=f.sku AND p.test_batch_id=" + qBatch + " AND p.is_test_data IS TRUE ON CONFLICT (marketplace_product_id) DO UPDATE SET provider=EXCLUDED.provider,provider_photo_id=EXCLUDED.provider_photo_id,photographer_name=EXCLUDED.photographer_name,photographer_profile_url=EXCLUDED.photographer_profile_url,photo_page_url=EXCLUDED.photo_page_url;",
    '',
    'UPDATE public.marketplace_product_attribute_values v SET value=to_jsonb(CASE d.attribute_key WHEN \'sale_eligibility\' THEN \'not_reviewed\' ELSE \'not_assessed\' END),updated_at=NOW() FROM public.product_attribute_definitions d,public.marketplace_products p WHERE v.definition_id=d.id AND v.marketplace_product_id=p.id AND p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + " AND d.scope='system' AND d.attribute_key IN ('sale_eligibility','regulatory_classification','medicine_schedule');",
    'DELETE FROM public.marketplace_product_attribute_values v USING public.product_attribute_definitions d,public.marketplace_products p WHERE v.definition_id=d.id AND v.marketplace_product_id=p.id AND p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + " AND d.scope='system' AND d.attribute_key IN ('prescription_required','active_ingredients','registration_number','sahpra_registration_number');",
    "INSERT INTO public.marketplace_product_attribute_values(marketplace_product_id,definition_id,value) SELECT p.id,d.id,to_jsonb(a.attribute_value) FROM _pharma_fixture_products f JOIN public.marketplace_products p ON p.sku=f.sku AND p.test_batch_id=" + qBatch + " AND p.is_test_data IS TRUE CROSS JOIN LATERAL (VALUES ('brand',f.brand),('product_identity',f.product_name),('regulatory_classification','not_assessed'),('medicine_schedule','not_assessed'),('sale_eligibility','not_reviewed')) a(attribute_key,attribute_value) JOIN public.product_attribute_definitions d ON d.attribute_key=a.attribute_key AND d.scope='system' AND d.is_active IS TRUE WHERE f.is_new IS TRUE ON CONFLICT (marketplace_product_id,definition_id) DO UPDATE SET value=EXCLUDED.value,updated_at=NOW();",
    '',
    'CREATE TEMP TABLE _pharma_fixture_orders(order_number text primary key,sku text,quantity int,days_ago int,customer_name text,customer_phone text,customer_email text,status text,payment_status text) ON COMMIT DROP;',
    'INSERT INTO _pharma_fixture_orders VALUES', orderRows + ';',
    'DO ' + String.fromCharCode(36, 36) + ' BEGIN',
    "IF EXISTS (SELECT 1 FROM _pharma_fixture_orders seed JOIN public.marketplace_orders existing ON existing.order_number=seed.order_number WHERE existing.test_batch_id IS DISTINCT FROM " + qBatch + " OR existing.is_test_data IS NOT TRUE) THEN RAISE EXCEPTION 'Fixture order number collides with a non-fixture order or another batch.'; END IF;",
    'END ' + String.fromCharCode(36, 36) + ';',
    "UPDATE public.marketplace_orders SET payment_status='unpaid',updated_at=NOW() WHERE test_batch_id=" + qBatch + " AND is_test_data IS TRUE AND payment_status='paid' AND order_number IN (SELECT order_number FROM _pharma_fixture_orders WHERE payment_status='paid');",
    'INSERT INTO public.marketplace_orders (order_number,customer_name,customer_phone,customer_email,delivery_address,subtotal,status,payment_status,created_at,updated_at,is_test_data,test_batch_id,confirmation_email_status,confirmation_email_error)',
    "SELECT seed.order_number,seed.customer_name,seed.customer_phone,seed.customer_email,'Synthetic Beta QA address; not for fulfilment.',ROUND(p.price*seed.quantity,2),seed.status,CASE WHEN seed.payment_status='paid' THEN 'unpaid' ELSE seed.payment_status END,NOW()-make_interval(days=>seed.days_ago),NOW()-make_interval(days=>seed.days_ago),TRUE," + qBatch + ",'not_configured','Beta QA fixture; no email dispatched.'",
    'FROM _pharma_fixture_orders seed JOIN public.marketplace_products p ON p.sku=seed.sku',
    'ON CONFLICT (order_number) DO NOTHING;',
    "INSERT INTO public.marketplace_payment_attempts(order_id,provider,provider_reference,amount,currency,status,is_test_data,metadata,created_at) SELECT o.id,'simulated','SIM-PHARM-QA-PAY-'||o.order_number,o.subtotal,'ZAR',CASE seed.payment_status WHEN 'paid' THEN 'succeeded' WHEN 'failed' THEN 'failed' ELSE 'pending' END,TRUE,jsonb_build_object('fixture_batch',o.test_batch_id,'mode','beta_simulated','no_funds_collected',TRUE),o.created_at FROM public.marketplace_orders o JOIN _pharma_fixture_orders seed ON seed.order_number=o.order_number WHERE o.test_batch_id=" + qBatch + " AND o.is_test_data IS TRUE AND NOT EXISTS (SELECT 1 FROM public.marketplace_payment_attempts pa WHERE pa.provider='simulated' AND pa.provider_reference='SIM-PHARM-QA-PAY-'||o.order_number);",
    'DO $$ DECLARE fixture_order RECORD; payment_attempt_id UUID; BEGIN',
    "FOR fixture_order IN SELECT o.id,o.order_number FROM public.marketplace_orders o JOIN _pharma_fixture_orders seed ON seed.order_number=o.order_number WHERE o.test_batch_id=" + qBatch + " AND o.is_test_data IS TRUE AND seed.payment_status='paid' LOOP",
    "SELECT pa.id INTO payment_attempt_id FROM public.marketplace_payment_attempts pa WHERE pa.order_id=fixture_order.id AND pa.provider='simulated' AND pa.provider_reference='SIM-PHARM-QA-PAY-'||fixture_order.order_number AND pa.status='succeeded' AND pa.is_test_data IS TRUE;",
    "IF payment_attempt_id IS NULL THEN RAISE EXCEPTION 'A successful simulated payment attempt is required for fixture order %.',fixture_order.order_number; END IF;",
    "PERFORM set_config('app.payment_attempt_id',payment_attempt_id::text,TRUE);",
    "UPDATE public.marketplace_orders SET payment_status='paid',updated_at=NOW() WHERE id=fixture_order.id AND payment_status IS DISTINCT FROM 'paid';",
    'END LOOP;',
    "PERFORM set_config('app.payment_attempt_id','',TRUE);",
    'END $$;',
    "INSERT INTO public.marketplace_order_items(order_id,marketplace_product_id,marketplace_variant_id,product_name,variant_name,sku,unit_price,quantity,line_total,options,created_at) SELECT o.id,p.id,NULL,p.name,'',p.sku,p.price,seed.quantity,ROUND(p.price*seed.quantity,2),'{}'::jsonb,o.created_at FROM _pharma_fixture_orders seed JOIN public.marketplace_orders o ON o.order_number=seed.order_number AND o.test_batch_id=" + qBatch + " AND o.is_test_data IS TRUE JOIN public.marketplace_products p ON p.sku=seed.sku AND p.test_batch_id=" + qBatch + " AND p.is_test_data IS TRUE WHERE NOT EXISTS (SELECT 1 FROM public.marketplace_order_items oi WHERE oi.order_id=o.id AND oi.marketplace_product_id=p.id);",
    '',
    "INSERT INTO public.marketplace_inventory_reservations(order_id,order_item_id,marketplace_product_id,marketplace_variant_id,quantity,status,created_at,updated_at) SELECT o.id,oi.id,oi.marketplace_product_id,oi.marketplace_variant_id,oi.quantity,CASE WHEN o.status IN ('confirmed','processing','shipped','delivered') AND o.payment_status='paid' THEN 'committed' ELSE 'released' END,o.created_at,o.updated_at FROM public.marketplace_order_items oi JOIN public.marketplace_orders o ON o.id=oi.order_id JOIN public.marketplace_products p ON p.id=oi.marketplace_product_id WHERE p.test_batch_id=" + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + ' AND o.is_test_data IS TRUE AND o.test_batch_id=' + qBatch + ' ON CONFLICT (order_item_id) DO NOTHING;',
    '',
    'WITH stock_seed(movement_type,quantity_delta,days_ago,reason) AS (VALUES (\'opening_stock\',120,60,\'Beta QA fixture opening stock; simulated, not physical supplier inventory.\'),(\'replenishment\',30,35,\'Beta QA fixture historical replenishment; simulated.\'),(\'adjustment_increase\',5,24,\'Beta QA fixture historical stock adjustment increase; simulated.\'),(\'adjustment_decrease\',-2,18,\'Beta QA fixture historical stock adjustment decrease; simulated.\'))',
    "INSERT INTO public.marketplace_inventory_movements(marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,reason,actor_email,created_at) SELECT p.id,NULL,s.movement_type,s.quantity_delta,0,'admin',s.reason,'beta-qa-fixtures@simatu.test',NOW()-make_interval(days=>s.days_ago) FROM public.marketplace_products p JOIN public.marketplace_categories c ON c.id=p.marketplace_category_id CROSS JOIN stock_seed s WHERE c.slug='pharmaceuticals' AND p.test_batch_id=" + qBatch + ' AND NOT EXISTS (SELECT 1 FROM public.marketplace_inventory_movements m WHERE m.marketplace_product_id=p.id AND m.movement_type=s.movement_type AND m.reason=s.reason);',
    '',
    "INSERT INTO public.marketplace_inventory_movements(marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,reason,actor_email,created_at) SELECT p.id,NULL,'replenishment',f.invoice_quantity,0,'admin','Supplier invoice 209181930 dated 2026-12-02; invoice quantity source for Beta QA only, not verified physical stock.','beta-qa-fixtures@simatu.test',TIMESTAMPTZ '2026-12-02 12:00:00+02' FROM _pharma_fixture_products f JOIN public.marketplace_products p ON p.sku=f.sku AND p.test_batch_id=" + qBatch + " AND p.is_test_data IS TRUE WHERE f.invoice_quantity IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.marketplace_inventory_movements m WHERE m.marketplace_product_id=p.id AND m.movement_type='replenishment' AND m.reason='Supplier invoice 209181930 dated 2026-12-02; invoice quantity source for Beta QA only, not verified physical stock.');",
    '',
    'WITH fixture_items AS (SELECT o.id AS order_id,o.order_number,o.status,o.payment_status,o.created_at,oi.id AS item_id,oi.marketplace_product_id,oi.quantity FROM public.marketplace_order_items oi JOIN public.marketplace_orders o ON o.id=oi.order_id JOIN public.marketplace_products p ON p.id=oi.marketplace_product_id WHERE p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + ' AND o.is_test_data IS TRUE AND o.test_batch_id=' + qBatch + ')',
    "INSERT INTO public.marketplace_inventory_movements(marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,source_id,reason,created_at) SELECT i.marketplace_product_id,NULL,'reservation',0,i.quantity,'order',i.order_id,'Beta QA fixture reservation: '||i.order_number||' / '||i.item_id,i.created_at FROM fixture_items i WHERE NOT EXISTS (SELECT 1 FROM public.marketplace_inventory_movements m WHERE m.source_id=i.order_id AND m.marketplace_product_id=i.marketplace_product_id AND m.movement_type='reservation' AND m.reason='Beta QA fixture reservation: '||i.order_number||' / '||i.item_id);",
    '',
    'WITH fixture_items AS (SELECT o.id AS order_id,o.order_number,o.status,o.payment_status,o.created_at,oi.id AS item_id,oi.marketplace_product_id,oi.quantity FROM public.marketplace_order_items oi JOIN public.marketplace_orders o ON o.id=oi.order_id JOIN public.marketplace_products p ON p.id=oi.marketplace_product_id WHERE p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + ' AND o.is_test_data IS TRUE AND o.test_batch_id=' + qBatch + ')',
    "INSERT INTO public.marketplace_inventory_movements(marketplace_product_id,marketplace_variant_id,movement_type,quantity_delta,reserved_delta,source_type,source_id,reason,created_at) SELECT i.marketplace_product_id,NULL,CASE WHEN i.status IN ('confirmed','processing','shipped','delivered') AND i.payment_status='paid' THEN 'fulfilment' ELSE 'reservation_release' END,CASE WHEN i.status IN ('confirmed','processing','shipped','delivered') AND i.payment_status='paid' THEN -i.quantity ELSE 0 END,-i.quantity,'order',i.order_id,'Beta QA fixture fulfilment or release: '||i.order_number||' / '||i.item_id,i.created_at+INTERVAL '1 hour' FROM fixture_items i WHERE NOT EXISTS (SELECT 1 FROM public.marketplace_inventory_movements m WHERE m.source_id=i.order_id AND m.marketplace_product_id=i.marketplace_product_id AND m.movement_type IN ('fulfilment','reservation_release') AND m.reason='Beta QA fixture fulfilment or release: '||i.order_number||' / '||i.item_id);",
    '',
    'INSERT INTO public.marketplace_inventory_balances(marketplace_product_id,marketplace_variant_id,on_hand_quantity,reserved_quantity,is_initialized,updated_at)',
    'SELECT p.id,NULL,COALESCE(SUM(m.quantity_delta),0)::int,COALESCE(SUM(m.reserved_delta),0)::int,TRUE,NOW() FROM public.marketplace_products p LEFT JOIN public.marketplace_inventory_movements m ON m.marketplace_product_id=p.id AND m.marketplace_variant_id IS NULL AND (m.reason IN (\'Beta QA fixture opening stock; simulated, not physical supplier inventory.\',\'Beta QA fixture historical replenishment; simulated.\',\'Beta QA fixture historical stock adjustment increase; simulated.\',\'Beta QA fixture historical stock adjustment decrease; simulated.\',\'Supplier invoice 209181930 dated 2026-12-02; invoice quantity source for Beta QA only, not verified physical stock.\') OR m.reason LIKE \'Beta QA fixture reservation:%\' OR m.reason LIKE \'Beta QA fixture fulfilment or release:%\') WHERE p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + ' GROUP BY p.id',
    'ON CONFLICT (marketplace_product_id) WHERE marketplace_variant_id IS NULL DO UPDATE SET on_hand_quantity=EXCLUDED.on_hand_quantity,reserved_quantity=EXCLUDED.reserved_quantity,is_initialized=TRUE,updated_at=NOW();',
    '',
    'CREATE TEMP TABLE _pharma_fixture_events(event_type text,sku text,days_ago int,session_key text,event_value numeric(14,2)) ON COMMIT DROP;',
    'INSERT INTO _pharma_fixture_events VALUES', eventRows + ';',
    "INSERT INTO public.marketplace_discovery_events(event_type,tile_key,category_slug,subcategory_slug,product_id,session_key,event_value,created_at,event_day) SELECT f.event_type,'pharmaceuticals-'||s.slug,'pharmaceuticals',s.slug,p.id,f.session_key,f.event_value,NOW()-make_interval(days=>f.days_ago),CURRENT_DATE-f.days_ago FROM _pharma_fixture_events f JOIN public.marketplace_products p ON p.sku=f.sku AND p.test_batch_id=" + qBatch + " AND p.is_test_data IS TRUE JOIN public.marketplace_subcategories s ON s.id=p.marketplace_subcategory_id ON CONFLICT DO NOTHING;",
    "INSERT INTO public.marketplace_discovery_events(event_type,tile_key,category_slug,subcategory_slug,product_id,session_key,event_value,created_at,event_day) SELECT 'purchase','pharmaceuticals-'||s.slug,'pharmaceuticals',s.slug,p.id,'beta-pharma-purchase:'||o.order_number||':'||oi.id,oi.line_total,o.created_at,o.created_at::date FROM public.marketplace_order_items oi JOIN public.marketplace_orders o ON o.id=oi.order_id JOIN public.marketplace_products p ON p.id=oi.marketplace_product_id JOIN public.marketplace_subcategories s ON s.id=p.marketplace_subcategory_id WHERE p.test_batch_id=" + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + " AND o.is_test_data IS TRUE AND o.test_batch_id=" + qBatch + " AND o.payment_status='paid' AND o.status <> 'cancelled' AND NOT EXISTS (SELECT 1 FROM public.marketplace_discovery_events e WHERE e.event_type='purchase' AND e.session_key='beta-pharma-purchase:'||o.order_number||':'||oi.id);",
    '',
    'DO $$ DECLARE pharma_category_id UUID; BEGIN',
    "SELECT id INTO pharma_category_id FROM public.marketplace_categories WHERE slug='pharmaceuticals';",
    "IF pharma_category_id IS NULL THEN RAISE EXCEPTION 'Pharmaceuticals category is missing.'; END IF;",
    'IF (SELECT COUNT(*) FROM public.marketplace_products p WHERE p.marketplace_category_id=pharma_category_id AND p.test_batch_id=' + qBatch + ') < ' + String(expectedProducts) + ' THEN RAISE EXCEPTION \'Fixture product count below generated target.\'; END IF;',
    'IF EXISTS (SELECT p.image_url FROM public.marketplace_products p WHERE p.marketplace_category_id=pharma_category_id AND p.test_batch_id=' + qBatch + ' GROUP BY p.image_url HAVING COUNT(*)>1) THEN RAISE EXCEPTION \'Duplicate fixture images detected.\'; END IF;',
    "IF EXISTS (SELECT s.id FROM public.marketplace_subcategories s LEFT JOIN public.marketplace_products p ON p.marketplace_subcategory_id=s.id AND p.test_batch_id=" + qBatch + " WHERE s.marketplace_category_id=pharma_category_id AND s.is_active IS TRUE AND s.publication_status='published' GROUP BY s.id HAVING COUNT(p.id)<15) THEN RAISE EXCEPTION 'A published subcategory has fewer than 15 fixture products.'; END IF;",
    "IF EXISTS (SELECT 1 FROM public.marketplace_inventory_balances b JOIN public.marketplace_products p ON p.id=b.marketplace_product_id WHERE p.test_batch_id=" + qBatch + " AND p.marketplace_category_id=pharma_category_id AND (b.is_initialized IS NOT TRUE OR b.on_hand_quantity<=0 OR b.reserved_quantity<>0)) THEN RAISE EXCEPTION 'Fixture inventory balances are invalid.'; END IF;",
    "IF NOT EXISTS (SELECT 1 FROM public.marketplace_discovery_events e JOIN public.marketplace_products p ON p.id=e.product_id WHERE p.test_batch_id=" + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + " AND e.event_type='click') THEN RAISE EXCEPTION 'Fixture product engagement history is missing.'; END IF;",
    'IF NOT EXISTS (SELECT 1 FROM public.marketplace_order_items oi JOIN public.marketplace_orders o ON o.id=oi.order_id JOIN public.marketplace_products p ON p.id=oi.marketplace_product_id WHERE p.test_batch_id=' + qBatch + " AND p.marketplace_category_id=(SELECT id FROM public.marketplace_categories WHERE slug='pharmaceuticals')" + ' AND o.test_batch_id=' + qBatch + ') THEN RAISE EXCEPTION \'Fixture order history is missing.\'; END IF;',
    'END $$;',
    '',
    'COMMIT;',
  ].join('\n');
}

async function loadUnsplashPhotos(slug, key, cache, usedPhotoIds = new Set(), usedPhotoUrls = new Set(), requiredCount = 15) {
  cache.search ||= {};
  const catalogue = CATALOGUE[slug];
  const sharedQueries = [
    'pharmacy healthcare products packaging',
    'medical equipment supplies product photography',
    'personal care products packaging photography',
    'wellness health products white background',
    'medicine bottles boxes pharmacy shelves',
    'first aid medical supplies product photography',
    'cosmetics skincare haircare product packaging',
    'healthcare accessories product photography',
  ];
  const queries = [
    { query: catalogue.query, key: slug },
    ...(catalogue.fallbackQueries || []).map((query) => ({ query, key: slug + ':fallback:' + createHash('sha1').update(query).digest('hex').slice(0, 12) })),
    ...sharedQueries.map((query) => ({ query, key: 'shared-pharmaceuticals:' + createHash('sha1').update(query).digest('hex').slice(0, 12) })),
  ];
  const all = [];
  const seenIds = new Set();
  const seenUrls = new Set();

  const exhaustedPools = [];
  for (const pool of queries) {
    const query = pool.query;
    const queryKey = pool.key;
    let poolCount = 0;

    for (let page = 1; page <= PAGE_COUNT; page += 1) {
      const cacheKey = queryKey + ':page:' + page;
      if (!Array.isArray(cache.search[cacheKey])) {
        const url = new URL('https://api.unsplash.com/search/photos');
        url.searchParams.set('query', query);
        url.searchParams.set('per_page', '30');
        url.searchParams.set('page', String(page));
        url.searchParams.set('orientation', 'squarish');
        url.searchParams.set('content_filter', 'high');
        const response = await fetch(url, { headers: { Authorization: 'Client-ID ' + key, 'Accept-Version': 'v1' } });
        if (!response.ok) {
          const details = await response.text().catch(() => '');
          const remaining = response.headers.get('X-Ratelimit-Remaining');
          const limit = response.headers.get('X-Ratelimit-Limit');
          const reset = response.headers.get('X-Ratelimit-Reset');
          throw new Error('Unsplash request failed for ' + slug + ' (HTTP ' + response.status + ').'
            + (details ? ' Response: ' + details.slice(0, 500) : '')
            + (remaining !== null ? ' Rate limit remaining: ' + remaining + '/' + limit : '')
            + (reset ? ' Rate limit reset: ' + reset : ''));
        }
        const body = await response.json();
        cache.search[cacheKey] = (body.results || []).map((photo) => ({
          id: photo.id, url: photo.urls?.regular || photo.urls?.small,
          description: photo.alt_description || photo.description || '',
          tags: (photo.tags || []).map((tag) => tag.title).filter(Boolean),
          photographer: photo.user?.name || 'Unsplash contributor',
          photographerUrl: withAttribution(photo.user?.links?.html || 'https://unsplash.com'),
          photoPageUrl: withAttribution(photo.links?.html || 'https://unsplash.com'),
        })).filter((photo) => photo.id && photo.url);
        saveCache(cache);
        await new Promise((resolve) => setTimeout(resolve, 150));
      }

      const pagePhotos = cache.search[cacheKey];
      if (pagePhotos.length === 0) break;
      for (const photo of pagePhotos) {
        if (seenIds.has(photo.id) || seenUrls.has(photo.url)) continue;
        seenIds.add(photo.id);
        seenUrls.add(photo.url);
        all.push(photo);
        poolCount += 1;
      }
    }

    if (poolCount === 0) exhaustedPools.push(query);
    const unusedCount = all.filter((photo) => !usedPhotoIds.has(photo.id) && !usedPhotoUrls.has(photo.url)).length;
    if (unusedCount >= requiredCount) break;
  }

  const unusedCount = all.filter((photo) => !usedPhotoIds.has(photo.id) && !usedPhotoUrls.has(photo.url)).length;
  if (unusedCount < requiredCount) {
    throw new Error('Unsplash image pool exhausted for ' + slug + ': need ' + requiredCount
      + ' unused unique images, found ' + unusedCount + '. Empty query pools: '
      + (exhaustedPools.length ? exhaustedPools.join(' | ') : 'none') + '.');
  }
  return all;
}
function scorePhoto(photo, query) {
  const text = (photo.description + ' ' + (photo.tags || []).join(' ')).toLowerCase();
  return query.toLowerCase().split(/[^a-z0-9]+/).filter((term) => term.length > 2)
    .reduce((score, term) => score + (text.includes(term) ? 2 : 0), 0);
}
function withAttribution(value) {
  try {
    const url = new URL(value);
    url.searchParams.set('utm_source', 'simatu');
    url.searchParams.set('utm_medium', 'referral');
    return url.toString();
  } catch {
    return 'https://unsplash.com/?utm_source=simatu&utm_medium=referral';
  }
}
function loadCache() {
  try { return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')); }
  catch { return { search: {} }; }
}
function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + '\n');
}
function sqlQuote(value) {
  return "'" + String(value ?? '').replace(/'/g, "''") + "'";
}
function readEnv(name) {
  if (process.env[name]) return process.env[name];
  for (const file of ['.env.local', '.env']) {
    const fullPath = path.join(ROOT, file);
    if (!fs.existsSync(fullPath)) continue;
    const line = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/).find((entry) => entry.trim().startsWith(name + '='));
    if (!line) continue;
    const value = line.slice(line.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '');
    if (value) { process.env[name] = value; return value; }
  }
  return '';
}
