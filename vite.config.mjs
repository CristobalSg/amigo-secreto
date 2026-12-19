import { defineConfig, loadEnv } from 'vite'
import tailwind from '@tailwindcss/vite'
import { handle, remote } from './server/http.mjs'
import { createService } from './server/core.mjs'
export default defineConfig(({ mode }) => ({
  esbuild: { jsx: 'automatic' },
  server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.local-db/**'] } },
  plugins: [
    tailwind(),
    {
      name: 'amigo-dev-api',
      async configureServer(server) {
        let service
        if (mode === 'sandbox') {
          const { localDatabase } = await import('./server/local.mjs')
          const { db, rpc } = await localDatabase('.local-db')
          service = createService(rpc, 'prueba-local-exclusiva-sin-datos-reales', false)
          server.httpServer?.once('close', () => db.close())
        } else service = remote(loadEnv(mode, process.cwd(), ''))
        server.middlewares.use('/api/game', (req, res) => handle(req, res, service))
      },
    },
  ],
}))
