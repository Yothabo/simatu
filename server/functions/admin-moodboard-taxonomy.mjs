import { Pool } from 'pg';
import { marketplaceDbSsl, runtimeDatabaseUrl } from './_shared/marketplace-db-ssl.mjs';
import { requireAdmin } from './_shared/auth.mjs';

const pool = new Pool({
  connectionString: runtimeDatabaseUrl(),
  ssl: marketplaceDbSsl(),
  max: 2,
  idleTimeoutMillis: 10000,
  connectionTimeoutMillis: 10000,
});
const json = (data, status = 200) => Response.json(data, {
  status, headers: { 'Cache-Control': 'private, no-store' },
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validName = (value) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 120;
const validSlug = (value) => typeof value === 'string' && slugPattern.test(value);
const validStatus = (value) => ['draft', 'published', 'archived'].includes(value);
const text = (value) => typeof value === 'string' ? value.trim() : '';

async function readTaxonomy() {
  const [categories, subcategories] = await Promise.all([
    pool.query(`SELECT id, name, slug, description, sort_order, is_active, publication_status,
                       image_url, image_jxl_url, image_alt_text, image_media_id
                FROM public.moodboard_categories ORDER BY sort_order, name`),
    pool.query(`SELECT s.id, s.category_id AS category_id, s.name, s.slug,
                       s.description, s.sort_order, s.is_active, s.publication_status,
                       s.image_url, s.image_jxl_url, s.image_alt_text, s.image_media_id
                FROM public.moodboard_subcategories s
                JOIN public.moodboard_categories c ON c.id=s.category_id
                ORDER BY c.sort_order, s.sort_order, s.name`),
  ]);
  return json({ categories: categories.rows, subcategories: subcategories.rows });
}

export default async (request) => {
  let admin;
  try { admin = await requireAdmin(request, pool); }
  catch (error) {
    console.error('[admin-moodboard-taxonomy] auth failed', error?.message || 'unknown');
    return json({ error: 'Unable to verify administrator access.' }, 503);
  }
  if (!admin) return json({ error: 'Authentication required.' }, 401);
  if (admin.role !== 'super_admin') return json({ error: 'Only the platform Super Admin may manage Moodboard taxonomy.' }, 403);

  if (request.method === 'GET') {
    try { return await readTaxonomy(); }
    catch (error) {
      console.error('[admin-moodboard-taxonomy] read failed', error?.code || error?.message || 'unknown');
      return json({ error: 'Moodboard taxonomy could not be loaded.' }, 503);
    }
  }
  if (!['POST', 'PATCH', 'DELETE'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'A valid JSON body is required.' }, 400); }
  const type = body?.type;
  if (!['category', 'subcategory'].includes(type)) return json({ error: 'A valid Moodboard taxonomy type is required.' }, 400);
  const isCategory = type === 'category';
  const table = isCategory ? 'moodboard_categories' : 'moodboard_subcategories';
  const id = text(body.id);
  if (request.method !== 'POST' && !uuid.test(id)) return json({ error: 'A valid taxonomy ID is required.' }, 400);

  if (request.method === 'DELETE') {
    try {
      const result = await pool.query(`DELETE FROM public.${table} WHERE id=$1 RETURNING id`, [id]);
      return result.rowCount ? json({ deleted: true, id }) : json({ error: 'Moodboard item not found.' }, 404);
    } catch (error) {
      console.error('[admin-moodboard-taxonomy] delete failed', error?.code || 'unknown');
      return json({ error: 'Moodboard item could not be deleted.' }, 409);
    }
  }

  const name = text(body.name);
  const slug = text(body.slug);
  const description = text(body.description);
  const sortOrder = body.sort_order ?? 0;
  const isActive = body.is_active !== false;
  const publicationStatus = body.publication_status || 'draft';
  if (!validName(name) || !validSlug(slug) || !Number.isInteger(sortOrder) || sortOrder < 0 || !validStatus(publicationStatus)) {
    return json({ error: 'Name, slug, sort order or publication status is invalid.' }, 400);
  }
  if (publicationStatus === 'published' && request.method === 'POST' && !body.image_media_id) {
    return json({ error: 'Upload a Moodboard image before publishing new taxonomy content.' }, 409);
  }

  if (publicationStatus === 'published' && request.method === 'PATCH') {
    try {
      const existing = await pool.query(`SELECT image_media_id, image_url FROM public.${table} WHERE id=$1`, [id]);
      if (!existing.rowCount) return json({ error: 'Moodboard item not found.' }, 404);
      if (!existing.rows[0].image_media_id && !existing.rows[0].image_url && !body.image_media_id) {
        return json({ error: 'Upload a Moodboard image before publishing this item.' }, 409);
      }
    } catch (error) {
      console.error('[admin-moodboard-taxonomy] publication check failed', error?.code || 'unknown');
      return json({ error: 'Moodboard publication could not be verified.' }, 503);
    }
  }

  try {
    let result;
    if (isCategory && request.method === 'POST') {
      result = await pool.query(
        `INSERT INTO public.moodboard_categories
          (name, slug, description, sort_order, is_active, publication_status)
         VALUES ($1,$2,$3,$4,$5,$6)
         RETURNING id, name, slug, description, sort_order, is_active, publication_status,
                   image_url, image_jxl_url, image_alt_text, image_media_id`,
        [name, slug, description, sortOrder, isActive, publicationStatus]
      );
      return json({ category: result.rows[0] }, 201);
    }
    if (!isCategory && request.method === 'POST') {
      const categoryId = text(body.category_id);
      if (!uuid.test(categoryId)) return json({ error: 'A valid parent category is required.' }, 400);
      result = await pool.query(
        `INSERT INTO public.moodboard_subcategories
          (category_id, name, slug, description, sort_order, is_active, publication_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         RETURNING id, category_id AS category_id, name, slug, description,
                   sort_order, is_active, publication_status, image_url, image_jxl_url,
                   image_alt_text, image_media_id`,
        [categoryId, name, slug, description, sortOrder, isActive, publicationStatus]
      );
      return json({ subcategory: result.rows[0] }, 201);
    }

    if (isCategory) {
      result = await pool.query(
        `UPDATE public.moodboard_categories SET
          name=$2, slug=$3, description=$4, sort_order=$5, is_active=$6,
          publication_status=$7, updated_at=now()
         WHERE id=$1
         RETURNING id, name, slug, description, sort_order, is_active, publication_status,
                   image_url, image_jxl_url, image_alt_text, image_media_id`,
        [id, name, slug, description, sortOrder, isActive, publicationStatus]
      );
      return result.rowCount ? json({ category: result.rows[0] }) : json({ error: 'Category not found.' }, 404);
    }
    result = await pool.query(
      `UPDATE public.moodboard_subcategories SET
        name=$2, slug=$3, description=$4, sort_order=$5, is_active=$6,
        publication_status=$7, updated_at=now()
       WHERE id=$1
       RETURNING id, category_id AS category_id, name, slug, description,
                 sort_order, is_active, publication_status, image_url, image_jxl_url,
                 image_alt_text, image_media_id`,
      [id, name, slug, description, sortOrder, isActive, publicationStatus]
    );
    return result.rowCount ? json({ subcategory: result.rows[0] }) : json({ error: 'Subcategory not found.' }, 404);
  } catch (error) {
    console.error('[admin-moodboard-taxonomy] write failed', error?.code || error?.message || 'unknown');
    if (error?.code === '23505') return json({ error: 'A category or subcategory with that slug already exists.' }, 409);
    if (error?.code === '23503') return json({ error: 'This Moodboard item is still referenced.' }, 409);
    return json({ error: 'Moodboard taxonomy could not be saved.' }, 503);
  }
};
