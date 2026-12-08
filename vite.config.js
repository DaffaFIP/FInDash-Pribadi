import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createRequire } from 'node:module'
import process from 'node:process'
import { Buffer } from 'node:buffer'

// Dev-only: serve the Vercel function api/ask.js on `npm run dev`
// (Vite otherwise answers POST /api/ask with index.html).
function devApiPlugin() {
  return {
    name: 'dev-api-ask',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value
      }
      const require = createRequire(import.meta.url)

      server.middlewares.use('/api/ask', async (req, res) => {
        // Reload on every request so edits to api/ask.js apply without restart.
        const file = require.resolve('./api/ask.js')
        delete require.cache[file]
        const handler = require(file)

        const chunks = []
        for await (const chunk of req) chunks.push(chunk)
        const raw = Buffer.concat(chunks).toString('utf8')
        try {
          req.body = raw ? JSON.parse(raw) : {}
        } catch {
          req.body = {}
        }

        res.status = (code) => {
          res.statusCode = code
          return res
        }
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(data))
        }
        await handler(req, res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    devApiPlugin(),
  ],
})
