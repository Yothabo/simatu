import { createIntelligenceEventIngestHandler } from '../../intelligence/server/ingest.mjs';
import { getIntelligencePool } from '../../intelligence/runtime/database.mjs';

const insertEvents = async (events) => {
  const result = await getIntelligencePool().query(
    'INSERT INTO intelligence.events ' +
    '(event_id, source, event_type, schema_version, occurred_at, correlation_id, session_key, payload) ' +
    'SELECT event_id, source, event_type, schema_version, occurred_at, correlation_id, session_key, payload ' +
    'FROM jsonb_to_recordset($1::jsonb) AS incoming(' +
    'event_id uuid, source text, event_type text, schema_version integer, occurred_at timestamptz, ' +
    'correlation_id uuid, session_key uuid, payload jsonb) ' +
    'ON CONFLICT (source, event_id) DO NOTHING RETURNING event_id',
    [JSON.stringify(events)],
  );
  return result.rowCount || 0;
};

export default createIntelligenceEventIngestHandler({
  env: process.env,
  persistEvents: insertEvents,
});
