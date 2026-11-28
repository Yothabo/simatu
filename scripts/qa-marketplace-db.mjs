import { Pool } from 'pg';
import { marketplaceDbSsl } from '../netlify/functions/_shared/marketplace-db-ssl.mjs';

const connectionString = process.env.SUPABASE_DB_URL;
if (!connectionString) {
  console.error('SUPABASE_DB_URL is required for read-only marketplace migration verification.');
  process.exit(2);
}
const pool = new Pool({ connectionString, ssl: marketplaceDbSsl(), max: 1, connectionTimeoutMillis: 8000 });
const requiredTables = ['marketplace_categories','marketplace_subcategories','marketplace_discovery_tiles','marketplace_content_media'];
try {
  const result = await pool.query(
    `SELECT table_name, to_regclass('public.' || table_name) IS NOT NULL AS exists
       FROM unnest($1::text[]) AS table_name ORDER BY table_name`,
    [requiredTables]
  );
  const missing = result.rows.filter((row) => !row.exists).map((row) => row.table_name);
  console.log('Marketplace schema verification (read-only):');
  for (const row of result.rows) console.log(`  ${row.exists ? 'OK' : 'MISSING'} public.${row.table_name}`);
  if (missing.length) {
    console.error('Missing tables. Do not auto-apply migrations; confirm database target and migration history first.');
    process.exitCode = 1;
  } else {
    console.log('All required marketplace tables exist. This does not verify migration history or RLS policy correctness.');
  }
} catch (error) {
  console.error('Database verification failed:', error.code || error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
