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

export default async (request) => {
  if (request.method !== 'GET') {
    return json({ error: 'Method not allowed.' }, 405, {
      Allow: 'GET',
      'Cache-Control': 'no-store',
    });
  }

  try {
    const categories = await supabaseRestGet('marketplace_categories', {
      select: 'id,slug,name,sort_order',
      is_active: 'eq.true',
      publication_status: 'eq.published',
      audience_policy: 'eq.general',
      order: 'sort_order.asc,name.asc',
    });
    const categoryIds = categories.map((category) => category.id);
    if (!categoryIds.length) {
      return json({ subcategories: [] }, 200, {
        'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
      });
    }

    const subcategories = await supabaseRestGet('marketplace_subcategories', {
      select: 'id,marketplace_category_id,slug,name,description,sort_order,image_media_id',
      marketplace_category_id: `in.(${categoryIds.join(',')})`,
      is_active: 'eq.true',
      publication_status: 'eq.published',
      order: 'sort_order.asc,name.asc',
    });

    const mediaIds = [...new Set(subcategories.map((subcategory) => subcategory.image_media_id).filter(Boolean))];
    const media = mediaIds.length
      ? await supabaseRestGet('marketplace_content_media', {
        select: 'id,jpeg_path,jxl_path,alt_text',
        id: `in.(${mediaIds.join(',')})`,
        retired_at: 'is.null',
      })
      : [];
    const categoryById = new Map(categories.map((category) => [category.id, category]));
    const categoryOrder = new Map(categories.map((category) => [category.id, Number(category.sort_order || 0)]));
    const mediaById = new Map(media.map((item) => [item.id, item]));
    const storageBase = getStorageBase();

    const result = subcategories
      .map((subcategory) => {
        const category = categoryById.get(subcategory.marketplace_category_id);
        const image = mediaById.get(subcategory.image_media_id) || {};
        const { image_media_id, ...publicSubcategory } = subcategory;
        return {
          ...publicSubcategory,
          category_slug: category?.slug || null,
          category_name: category?.name || null,
          image_alt_text: image.alt_text || null,
          image_url: storageUrl(image.jpeg_path, storageBase),
          image_jxl_url: storageUrl(image.jxl_path, storageBase),
          category_sort_order: categoryOrder.get(subcategory.marketplace_category_id) ?? 0,
        };
      })
      .sort((a, b) => a.category_sort_order - b.category_sort_order || Number(a.sort_order || 0) - Number(b.sort_order || 0) || String(a.name).localeCompare(String(b.name)))
      .map(({ category_sort_order, ...subcategory }) => subcategory);

    return json({ subcategories: result }, 200, {
      'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=600',
    });
  } catch (error) {
    console.error('[marketplace-subcategories] Data API read failed', {
      status: error?.status || null,
      errorMessage: error?.message || 'Unknown Data API error',
    });
    return json({ error: 'Marketplace subcategories are temporarily unavailable.' }, 500, {
      'Cache-Control': 'no-store',
    });
  }
};
