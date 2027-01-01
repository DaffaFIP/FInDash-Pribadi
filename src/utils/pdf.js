// PDF nota -> base64 JPEG, semua halaman disusun ke bawah. Dimuat hanya saat dibutuhkan.
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs'
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

const MAX_PAGES = 3
const MAX_WIDTH = 1200
const MAX_HEIGHT = 4800 // tinggi gabungan; 3 halaman A4 tetap terbaca
// Decoder gambar untuk PDF hasil scan (lihat pdfWasmPlugin di vite.config.js).
const WASM_URL = import.meta.env.DEV ? '/node_modules/pdfjs-dist/wasm/' : '/pdfjs-wasm/'

const fail = (message) => Object.assign(new Error(message), { friendly: true })

export async function pdfToJpeg(file) {
  const task = getDocument({ data: await file.arrayBuffer(), wasmUrl: WASM_URL })
  try {
    const doc = await task.promise
    if (doc.numPages > MAX_PAGES) throw fail(`PDF maksimal ${MAX_PAGES} halaman.`)

    const pages = []
    for (let n = 1; n <= doc.numPages; n++) pages.push(await doc.getPage(n))
    const sizes = pages.map((page) => page.getViewport({ scale: 1 }))
    const width = Math.max(...sizes.map((s) => s.width))
    const height = sizes.reduce((sum, s) => sum + s.height, 0)
    const scale = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height)

    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    let top = 0
    for (const page of pages) {
      const viewport = page.getViewport({ scale })
      const sheet = document.createElement('canvas')
      sheet.width = Math.round(viewport.width)
      sheet.height = Math.round(viewport.height)
      await page.render({ canvas: sheet, viewport }).promise
      ctx.drawImage(sheet, 0, top)
      top += sheet.height
    }
    return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
  } catch (err) {
    if (err.friendly) throw err
    throw fail(err.name === 'PasswordException'
      ? 'PDF berpassword. Buka kuncinya dulu.'
      : 'PDF tidak bisa dibuka.')
  } finally {
    await task.destroy()
  }
}
