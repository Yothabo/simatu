import { afterEach } from 'vitest';
import { JSDOM } from 'jsdom';

// Node 25+ exposes an experimental global localStorage that is unavailable
// unless --localstorage-file is configured. Vitest's jsdom global bridge can
// inherit that undefined value, masking jsdom's own origin-backed Storage.
// Provide a real jsdom Storage instance explicitly for browser-style tests.
const storageDom = new JSDOM('', { url: 'http://localhost/' });
const browserStorage = storageDom.window.localStorage;

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  value: browserStorage,
});
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: browserStorage,
});

// Function modules construct PostgreSQL pools at import time. Unit tests use
// a deliberately unreachable local URL unless a test supplies its own value.
process.env.SUPABASE_DB_RUNTIME_URL ??= 'postgresql://test:test@127.0.0.1:54322/test';
if (typeof globalThis.ResizeObserver === 'undefined') {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, 'ResizeObserver', { configurable: true, value: ResizeObserverMock });
}

import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

afterEach(() => cleanup());
