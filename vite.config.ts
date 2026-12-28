import legacy from '@vitejs/plugin-legacy'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { resolveApiBaseUrl } from './src/config/apiBaseUrl'

// https://vitejs.dev/config/
export default defineConfig(({ command, mode }) => {
  if (command === 'build' && mode === 'production') {
    // Fail fast: a production bundle must never silently ship pointing at
    // localhost or plain HTTP. VITE_API_BASE_URL is the only API env var;
    // REST and WebSocket URLs are both derived from it (api.config.ts).
    const env = loadEnv(mode, process.cwd(), '')
    resolveApiBaseUrl(process.env.VITE_API_BASE_URL ?? env.VITE_API_BASE_URL, true)
  }
  return {
    plugins: [
      react(),
      legacy()
    ],
    build: {
      // Stable vendor chunks: app-code updates don't bust the cached
      // Ionic/React/socket bundles on repeat visits.
      rollupOptions: {
        output: {
          manualChunks: {
            ionic: ['@ionic/react', '@ionic/react-router'],
            react: ['react', 'react-dom', 'react-router', 'react-router-dom'],
            realtime: ['@stomp/stompjs', 'sockjs-client'],
          },
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/setupTests.ts',
    }
  }
})
