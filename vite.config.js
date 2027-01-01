import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createRequire } from 'node:module'
import { readdirSync, readFileSync } from 'node:fs'
import { URL } from 'node:url'
import process from 'node:process'
import { Buffer } from 'node:buffer'

// Dev-only: serve the Vercel functions in api/ on `npm run dev`
// (Vite otherwise answers POST /api/* with index.html).
function devApiPlugin() {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value
      }
      const require = createRequire(import.meta.url)

      for (const name of ['ask', 'scan-receipt', 'receipts', 'admin-config', 'admin-users', 'guest-login']) {
        server.middlewares.use(`/api/${name}`, async (req, res) => {
          // Reload on every request so edits to api/ apply without restart.
          const file = require.resolve(`./api/${name}.js`)
          delete require.cache[file]
          delete require.cache[require.resolve('./api/_lib.js')]
          delete require.cache[require.resolve('./api/_config.js')]
          delete require.cache[require.resolve('./api/_storage.js')]
          delete require.cache[require.resolve('./api/_guest.js')]
          const handler = require(file)

          // Vercel mengisi req.query; Connect tidak.
          req.query = Object.fromEntries(new URLSearchParams(req.url.split('?')[1]))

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
      }
    },
  }
}

// Decoder wasm pdf.js untuk PDF hasil scan; pdf.js memuatnya lewat nama file asli.
function pdfWasmPlugin() {
  return {
    name: 'pdfjs-wasm',
    apply: 'build',
    generateBundle() {
      const dir = new URL('./node_modules/pdfjs-dist/wasm/', import.meta.url)
      for (const name of readdirSync(dir)) {
        if (!/^(jbig2|openjpeg|qcms)/.test(name)) continue
        this.emitFile({ type: 'asset', fileName: `pdfjs-wasm/${name}`, source: readFileSync(new URL(name, dir)) })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  // Email admin untuk tampilan menu; server tetap yang menegakkan.
  define: {
    __ADMIN_EMAIL__: JSON.stringify(loadEnv(mode, process.cwd(), '').admin_email || ''),
    // Hanya boolean: email akun demo tidak boleh ikut ke bundle.
    __GUEST_ENABLED__: JSON.stringify(Boolean(loadEnv(mode, process.cwd(), '').test_email)),
  },
  plugins: [
    react(),
    tailwindcss(),
    devApiPlugin(),
    pdfWasmPlugin(),
  ],
  server: {
    // Foto struk hanya boleh diambil lewat /api/receipts (perlu token).
    // Daftar ini menggantikan bawaan Vite, jadi bawaannya ditulis ulang.
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/storage/receipts/**'] },
    watch: { ignored: ['**/storage/receipts/**'] },
  },
}))
