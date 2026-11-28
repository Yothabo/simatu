import { supabaseRestGet } from './_shared/supabase-rest-read.mjs';

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}

function storageUrl(path, storageBase) {
  if (!path || !storageBase) return null;
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  return `${storageBase}/storage/v1/object/public/marketplace-media/${encodedPath}`;
}

function getStorageBase() {
  let base = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  while (base.endsWith('/')) base = base.slice(0, -1);
  return base;
}

/**
 * Public marketplace taxonomy read endpoint.
 * Restricted categories are intentionally omitted until server-side age
 * verification and authorization are implemented.
 */
export default async (request) => {
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405, {
      Allow: 'GET',
      'Cache-Control': 'no-store',
    });
  }

  try {
    const categories = await supabaseRestGet('marketplace_categories', {
      select: 'id,name,slug,description,sort_order,image_media_id',
      is_active: 'eq.true',
      publication_status: 'eq.published',
      audience_policy: 'eq.general',
      order: 'sort_order.asc,name.asc',
    });

    const mediaIds = [...new Set(categories.map((category) => category.image_media_id).filter(Boolean))];
    const media = mediaIds.length
      ? await supabaseRestGet('marketplace_content_media', {
        select: 'id,jpeg_path,jxl_path,alt_text',
        id: `in.(${mediaIds.join(',')})`,
        retired_at: 'is.null',
      })
      : [];
    const mediaById = new Map(media.map((item) => [item.id, item]));
    const storageBase = getStorageBase();

    const result = categories.map((category) => {
      const image = mediaById.get(category.image_media_id) || {};
      const { image_media_id, ...publicCategory } = category;
      return {
        ...publicCategory,
        image_alt_text: image.alt_text || null,
        image_url: storageUrl(image.jpeg_path, storageBase),
        image_jxl_url: storageUrl(image.jxl_path, storageBase),
      };
    });

    return json({ categories: result }, 200, {
      'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    });
  } catch (error) {
    console.error('[marketplace-categories] Data API read failed', {
      status: error?.status || null,
      errorMessage: error?.message || 'Unknown Data API error',
    });
    return json({ error: 'Marketplace categories are temporarily unavailable.' }, 500, {
      'Cache-Control': 'no-store',
    });
  }
};
