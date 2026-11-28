import { supabaseRestGet } from './_shared/supabase-rest-read.mjs';

export default async (request) => {
  if (request.method !== 'GET') {
    return Response.json({ error: 'Method not allowed.' }, {
      status: 405,
      headers: { Allow: 'GET', 'Cache-Control': 'no-store' },
    });
  }

  try {
    const [categories, tiles] = await Promise.all([
      supabaseRestGet('marketplace_categories', {
        select: 'id,name,slug',
        is_active: 'eq.true',
        publication_status: 'eq.published',
        audience_policy: 'eq.general',
      }),
      supabaseRestGet('marketplace_discovery_tiles', {
        select: 'id,title,image_url,alt_text,subtitle,destination_path,sort_order,marketplace_category_id',
        is_active: 'eq.true',
        order: 'sort_order.asc,title.asc',
      }),
    ]);

    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const result = tiles
      .filter((tile) => categoryById.has(tile.marketplace_category_id))
      .map((tile) => ({
        ...tile,
        category_name: categoryById.get(tile.marketplace_category_id).name,
        category_slug: categoryById.get(tile.marketplace_category_id).slug,
      }));

    return Response.json({ tiles: result }, {
      headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600' },
    });
  } catch (error) {
    console.error('[marketplace-discovery-tiles] Data API read failed', {
      status: error?.status || null,
      errorMessage: error?.message || 'Unknown Data API error',
    });
    return Response.json({ error: 'Discovery tiles unavailable.' }, {
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
};
