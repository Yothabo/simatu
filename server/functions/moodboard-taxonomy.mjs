import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});

export default async (request) => {
  if (request.method !== 'GET') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }
  try {
    const [categories, subcategories] = await Promise.all([
      pool.query(`SELECT id, slug, name, description, image_url, image_jxl_url, image_alt_text,
                        sort_order
                 FROM public.moodboard_categories
                 WHERE is_active IS TRUE AND publication_status='published'
                 ORDER BY sort_order, name`),
      pool.query(`SELECT s.id, s.slug, s.name, s.description, s.image_url, s.image_jxl_url,
                        s.image_alt_text, s.sort_order, c.slug AS category_slug
                 FROM public.moodboard_subcategories s
                 JOIN public.moodboard_categories c ON c.id=s.category_id
                 WHERE s.is_active IS TRUE AND s.publication_status='published'
                   AND c.is_active IS TRUE AND c.publication_status='published'
                 ORDER BY c.sort_order, s.sort_order, s.name`),
    ]);
    return Response.json({ categories: categories.rows, subcategories: subcategories.rows }, {
      headers: { 'Cache-Control': 'public, max-age=60, stale-while-revalidate=300' },
    });
  } catch (error) {
    console.error('[moodboard-taxonomy] optional database overlay unavailable', error?.code || error?.message || 'unknown');
    return Response.json({ error: 'Optional Moodboard metadata is unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
};
