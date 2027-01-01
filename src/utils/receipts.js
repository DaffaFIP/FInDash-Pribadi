const MAX_SIDE = 1600;

// File gambar -> base64 JPEG (sisi terpanjang maks. 1600 px, kualitas 0.8).
// PDF dirender ke JPEG juga, jadi server dan R2 hanya pernah menerima foto.
export async function compressImage(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const { pdfToJpeg } = await import('./pdf.js')
    return pdfToJpeg(file)
  }
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // area transparan jangan jadi hitam
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.8).split(',')[1]
}

async function api(user, url, { body, ...options } = {}) {
  const token = await user.getIdToken()
  return fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
  })
}

const TIMEOUT_MESSAGE = 'Koneksi terlalu lama. Coba lagi.'

const asTimeout = (err) => (err?.name === 'TimeoutError' ? new Error(TIMEOUT_MESSAGE) : err)

const receiptUrl = (key) => `/api/receipts?key=${encodeURIComponent(key)}`

export async function scanReceipt(user, image, categories, signal) {
  let res, data
  try {
    res = await api(user, '/api/scan-receipt', {
      method: 'POST',
      body: { image, categories },
      signal: AbortSignal.any([AbortSignal.timeout(60000), ...(signal ? [signal] : [])]),
    })
    data = await res.json().catch((err) => {
      if (err?.name === 'TimeoutError') throw err
      return null
    })
  } catch (err) {
    throw asTimeout(err)
  }
  if (!res.ok || !data) throw new Error(data?.error || 'Gagal membaca gambar. Coba lagi.')
  return data
}

// Tidak melempar: "" berarti foto tidak tersimpan.
export async function uploadReceipt(user, image) {
  try {
    const res = await api(user, '/api/receipts', {
      method: 'POST',
      body: { image },
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) return ''
    const { key } = await res.json()
    return key || ''
  } catch {
    return ''
  }
}

// Blob URL; pemanggil wajib URL.revokeObjectURL setelah selesai.
export async function fetchReceiptUrl(user, key) {
  try {
    const res = await api(user, receiptUrl(key), { signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error('Gagal memuat foto struk.')
    return URL.createObjectURL(await res.blob())
  } catch (err) {
    throw asTimeout(err)
  }
}

// Tidak melempar: gagal hapus foto tidak boleh menggagalkan hapus data.
export async function removeReceipt(user, key) {
  if (!key) return
  try {
    await api(user, receiptUrl(key), { method: 'DELETE', signal: AbortSignal.timeout(15000) })
  } catch {
    // diabaikan
  }
}

// Hapus semua foto milik pengguna. Tidak melempar: false berarti gagal.
export async function removeAllReceipts(user) {
  try {
    const res = await api(user, '/api/receipts?all=1', { method: 'DELETE', signal: AbortSignal.timeout(15000) })
    return res.ok
  } catch {
    return false
  }
}
