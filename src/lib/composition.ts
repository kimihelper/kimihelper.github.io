import type { ComposeSettings, Destination } from '@contracts/destinations'

const WIDTH = 1440
const HEIGHT = 1800

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException('合成已取消', 'AbortError')
}

function loadImage(source: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('照片或景點圖片載入失敗，請再試一次。'))
    image.src = source
  })
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('此瀏覽器暫時無法合成照片。')
  return { canvas, context }
}

function trimSubject(image: HTMLImageElement) {
  const { canvas, context } = makeCanvas(image.naturalWidth, image.naturalHeight)
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  let left = canvas.width
  let top = canvas.height
  let right = -1
  let bottom = -1

  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      if (pixels[(y * canvas.width + x) * 4 + 3] > 6) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
  }

  if (right < left || bottom < top) throw new Error('找不到去背主體，請重新處理照片。')
  const width = right - left + 1
  const height = bottom - top + 1
  const trimmed = makeCanvas(width, height)
  trimmed.context.drawImage(canvas, left, top, width, height, 0, 0, width, height)
  return {
    canvas: trimmed.canvas,
    bounds: {
      centerX: (left + width / 2) / canvas.width,
      centerY: (top + height / 2) / canvas.height,
    },
  }
}

function drawBackground(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const scale = Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight)
  const width = image.naturalWidth * scale
  const height = image.naturalHeight * scale
  context.drawImage(image, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height)
}

function colourSubject(source: HTMLCanvasElement, destination: Destination, settings: ComposeSettings) {
  const desiredHeight = HEIGHT * 0.80 * (settings.scale / 100)
  const factor = Math.min(desiredHeight / source.height, (WIDTH * 0.90) / source.width)
  const width = Math.max(1, Math.round(source.width * factor))
  const height = Math.max(1, Math.round(source.height * factor))
  const { canvas, context } = makeCanvas(width, height)
  const brightness = destination.brightness * (1 + settings.light / 160)
  context.filter = `brightness(${brightness}) saturate(${destination.saturation})`
  context.drawImage(source, 0, 0, width, height)
  context.filter = 'none'

  const warmth = destination.temperature + settings.warmth
  const imageData = context.getImageData(0, 0, width, height)
  const pixels = imageData.data
  for (let index = 0; index < pixels.length; index += 4) {
    if (pixels[index + 3] === 0) continue
    pixels[index] = Math.max(0, Math.min(255, pixels[index] * (1 + warmth / 360) + warmth / 7))
    pixels[index + 1] = Math.max(0, Math.min(255, pixels[index + 1] * (1 + Math.abs(warmth) / 1400)))
    pixels[index + 2] = Math.max(0, Math.min(255, pixels[index + 2] * (1 - warmth / 390) - warmth / 9))
  }
  context.putImageData(imageData, 0, 0)
  return canvas
}

function drawContactShadow(context: CanvasRenderingContext2D, left: number, top: number, width: number, height: number) {
  const shadowWidth = width * 0.78
  const shadowHeight = Math.max(30, height * 0.04)
  const centerX = left + width / 2
  const centerY = top + height - shadowHeight * 0.15
  context.save()
  context.translate(centerX, centerY)
  context.scale(1, shadowHeight / shadowWidth)
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, shadowWidth / 2)
  gradient.addColorStop(0, 'rgba(8, 10, 8, 0.48)')
  gradient.addColorStop(0.55, 'rgba(8, 10, 8, 0.22)')
  gradient.addColorStop(1, 'rgba(8, 10, 8, 0)')
  context.fillStyle = gradient
  context.beginPath()
  context.arc(0, 0, shadowWidth / 2, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

export async function composeTravelPhoto(
  foreground: Blob,
  destination: Destination,
  settings: ComposeSettings,
  signal?: AbortSignal,
): Promise<Blob> {
  throwIfAborted(signal)
  const foregroundUrl = URL.createObjectURL(foreground)
  try {
    const [subjectImage, backgroundImage] = await Promise.all([
      loadImage(foregroundUrl),
      loadImage(destination.image),
    ])
    throwIfAborted(signal)
    const trimmed = trimSubject(subjectImage)
    const subject = colourSubject(trimmed.canvas, destination, settings)
    throwIfAborted(signal)

    // 保留主體在原圖中的相對水平與垂直位置；水平滑桿以原位置為中心微調
    const fineTune = ((settings.positionX - 50) / 100) * WIDTH * 0.5
    const centerX = trimmed.bounds.centerX * WIDTH + fineTune
    const centerY = trimmed.bounds.centerY * HEIGHT
    const left = Math.max(0, Math.min(WIDTH - subject.width, Math.round(centerX - subject.width / 2)))
    const top = Math.max(0, Math.min(HEIGHT - subject.height, Math.round(centerY - subject.height / 2)))
    const { canvas, context } = makeCanvas(WIDTH, HEIGHT)
    drawBackground(context, backgroundImage)
    drawContactShadow(context, left, top, subject.width, subject.height)
    context.drawImage(subject, left, top)

    throwIfAborted(signal)
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => blob ? resolve(blob) : reject(new Error('JPG 輸出失敗，請再試一次。')),
        'image/jpeg',
        0.92,
      )
    })
  } finally {
    URL.revokeObjectURL(foregroundUrl)
  }
}
