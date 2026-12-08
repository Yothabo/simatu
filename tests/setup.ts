import { afterEach } from 'vitest';

// Function modules construct PostgreSQL pools at import time. Unit tests use
// a deliberately unreachable local URL unless a test supplies its own value.
process.env.SUPABASE_DB_RUNTIME_URL ??= 'postgresql://test:test@127.0.0.1:54322/test';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

afterEach(() => cleanup());
