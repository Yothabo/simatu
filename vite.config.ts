import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['@jsquash/jxl'],
  },
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    assetsDir: 'assets',
    rollupOptions: {
      input: {
        main: './index.html'
      }
    }
  },
  publicDir: 'public',
  server: {
    port: 5173,
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    // Give jsdom a real origin so its native Storage implementation is available.
    // The cart persistence tests must exercise browser storage, not a mock.
    environmentOptions: {
      jsdom: {
        url: 'http://localhost/',
      },
    },
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/unit/calendar-*.test.mjs', 'tests/unit/discovery-*.test.mjs', 'tests/unit/vercel/**/*.test.mjs', 'tests/unit/intelligence/**/*.test.mjs'],
    clearMocks: true,
    restoreMocks: true
  }
})
