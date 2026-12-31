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

// 分析原圖光線，判斷拍攝時段（日間／黃昏／夜晚），全部在裝置端完成
export async function analyzeDaytime(source) {
  const bitmap = await createImageBitmap(source)
  const size = 64
  const ratio = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * ratio))
  const height = Math.max(1, Math.round(bitmap.height * ratio))
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    bitmap.close()
    return { time: 'day', luminance: 0.5, warmth: 0 }
  }
  context.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  const { data } = context.getImageData(0, 0, width, height)
  const count = data.length / 4
  let luminanceSum = 0
  let warmthSum = 0
  for (let index = 0; index < data.length; index += 4) {
    const red = data[index]
    const green = data[index + 1]
    const blue = data[index + 2]
    luminanceSum += 0.2126 * red + 0.7152 * green + 0.0722 * blue
    warmthSum += red - blue
  }
  const luminance = luminanceSum / count / 255
  const warmth = warmthSum / count / 255
  let time = 'day'
  if (luminance < 0.3) time = 'night'
  else if (warmth > 0.1 && luminance < 0.6) time = 'sunset'
  return { time, luminance, warmth }
}

export async function loadSamplePhoto() {
  const response = await fetch(SAMPLE_PHOTO_URL)
  if (!response.ok) throw new Error('範例照片暫時無法載入。')
  const blob = await response.blob()
  return new File([blob], 'roamo-sample.jpg', { type: 'image/jpeg' })
}
