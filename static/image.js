export const SAMPLE_PHOTO_URL = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=1200&q=90'

export async function prepareImage(file, maxSize = 1600) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('請上傳 JPG、PNG 或 WebP 照片。')
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('照片請小於 12 MB，壓縮後再試一次。')
  }
  const bitmap = await createImageBitmap(file)
  const ratio = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * ratio))
  const height = Math.max(1, Math.round(bitmap.height * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('此瀏覽器暫時無法讀取照片。')
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => result ? resolve(result) : reject(new Error('照片轉換失敗，請改用 JPG 照片。')), 'image/jpeg', 0.92)
  })
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
}

export async function loadSamplePhoto() {
  const response = await fetch(SAMPLE_PHOTO_URL)
  if (!response.ok) throw new Error('範例照片暫時無法載入。')
  const blob = await response.blob()
  return new File([blob], 'roamo-sample.jpg', { type: 'image/jpeg' })
}
