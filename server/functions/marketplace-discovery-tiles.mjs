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
    return Response.json({ error: 'Method not allowed.' }, {
      status: 405,
      headers: { Allow: 'GET', 'Cache-Control': 'no-store' },
    });
  }

  try {
    const queryStartedAt = performance.now();
    const result = await pool.query(`
      SELECT c.slug AS category_slug, c.name AS category_name,
             c.description AS subtitle, c.sort_order,
             media.jpeg_path AS image_path, media.jxl_path AS image_jxl_path,
             media.alt_text AS alt_text,
             COALESCE((
               SELECT json_agg(subcategory.slug ORDER BY subcategory.sort_order, subcategory.slug)
               FROM public.service_taxonomy_subcategories subcategory
               WHERE subcategory.category_slug = c.slug
                 AND subcategory.discovery_visible IS TRUE
             ), '[]'::json) AS visible_subcategory_slugs
      FROM public.service_taxonomy_categories c
      LEFT JOIN public.marketplace_content_media media
        ON media.id = c.image_media_id AND media.retired_at IS NULL
      WHERE c.discovery_visible IS TRUE
      ORDER BY c.sort_order, c.slug
    `);
    const storageBase = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\\/+$/, '');
    const publicMediaUrl = (path) => path && storageBase
      ? `${storageBase}/storage/v1/object/public/marketplace-media/${path.split('/').map(encodeURIComponent).join('/')}`
      : null;
    const tiles = result.rows.map(({ image_path, image_jxl_path, ...tile }) => ({
      ...tile,
      image_url: publicMediaUrl(image_path),
      image_jxl_url: publicMediaUrl(image_jxl_path),
    }));
    const queryDurationMs = Math.round(performance.now() - queryStartedAt);
    return Response.json({ tiles }, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600', 'Server-Timing': `db;dur=${queryDurationMs}` },
    });
  } catch (error) {
    console.error('[marketplace-discovery-tiles] service taxonomy read failed', error?.code || error?.message);
    return Response.json({ error: 'Discovery tiles unavailable.' }, {
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
};
