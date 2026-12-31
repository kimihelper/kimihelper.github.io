"""Verifier v2 — 人物位置錨點功能驗證。

以合成透明 fixture（非使用者照片）在本機或公開網址直接呼叫
/static/composition.js 的 composeTravelPhoto，量測輸出 JPG 中主體的
normalized 中心，確認：
1. positionX = 50 時主體中心與原圖一致（水平與垂直皆保留）。
2. positionX = 80 時主體中心只向右微調 15% 畫布寬度。

用法：python3 verifier/v2/check-anchor.py <base-url>
例如：python3 verifier/v2/check-anchor.py http://localhost:3002/static-preview.html
     python3 verifier/v2/check-anchor.py https://kimihelper.github.io/
"""
import json
import sys

from playwright.sync_api import sync_playwright

PAGE_JS = """
async ([posX]) => {
  const { composeTravelPhoto } = await import('/static/composition.js')

  // 合成 fixture：800 × 1000 透明底，紅色主體位於中心 (0.30, 0.40)
  const source = document.createElement('canvas')
  source.width = 800
  source.height = 1000
  const sctx = source.getContext('2d')
  sctx.fillStyle = 'rgb(220, 20, 20)'
  sctx.fillRect(160, 250, 160, 300) // bounds center = (240/800, 400/1000) = (0.30, 0.40)
  const foreground = await new Promise((resolve) => source.toBlob(resolve, 'image/png'))

  // 純藍背景，繞過網絡
  const bg = document.createElement('canvas')
  bg.width = 1440
  bg.height = 1800
  const bctx = bg.getContext('2d')
  bctx.fillStyle = 'rgb(20, 20, 220)'
  bctx.fillRect(0, 0, bg.width, bg.height)
  const destination = {
    image: bg.toDataURL('image/png'),
    brightness: 1,
    saturation: 1,
    temperature: 0,
  }

  const blob = await composeTravelPhoto(foreground, destination, {
    scale: 100,
    positionX: posX,
    light: 0,
    warmth: 0,
  })

  const url = URL.createObjectURL(blob)
  const image = new Image()
  await new Promise((resolve, reject) => {
    image.onload = resolve
    image.onerror = reject
    image.src = url
  })
  const out = document.createElement('canvas')
  out.width = image.naturalWidth
  out.height = image.naturalHeight
  const octx = out.getContext('2d', { willReadFrequently: true })
  octx.drawImage(image, 0, 0)
  const pixels = octx.getImageData(0, 0, out.width, out.height).data
  let minX = out.width
  let maxX = -1
  let minY = out.height
  let maxY = -1
  let count = 0
  for (let y = 0; y < out.height; y += 1) {
    for (let x = 0; x < out.width; x += 1) {
      const i = (y * out.width + x) * 4
      if (pixels[i] > 140 && pixels[i + 1] < 110 && pixels[i + 2] < 110) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
        count += 1
      }
    }
  }
  URL.revokeObjectURL(url)
  if (count < 1000) return { error: 'subject pixels not found', count }
  return {
    width: out.width,
    height: out.height,
    count,
    centerX: (minX + maxX + 1) / 2 / out.width,
    centerY: (minY + maxY + 1) / 2 / out.height,
  }
}
"""

EXPECTED_CENTER_X = 0.30
EXPECTED_CENTER_Y = 0.40
TOLERANCE = 0.03
FINE_TUNE_EXPECTED = 0.15  # (80-50)/100 * 0.5


def main() -> int:
    base = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:3002/static-preview.html'
    checks = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        console_errors = []
        page.on('console', lambda msg: console_errors.append(msg.text) if msg.type == 'error' else None)
        page.goto(base, wait_until='networkidle')
        centered = page.evaluate(PAGE_JS, [50])
        shifted = page.evaluate(PAGE_JS, [80])
        browser.close()

    checks.append({
        'name': 'Anchor preserves original center (positionX=50)',
        'pass': 'error' not in centered
        and abs(centered['centerX'] - EXPECTED_CENTER_X) <= TOLERANCE
        and abs(centered['centerY'] - EXPECTED_CENTER_Y) <= TOLERANCE,
        'value': centered,
        'expected': {'centerX': EXPECTED_CENTER_X, 'centerY': EXPECTED_CENTER_Y},
    })
    delta = shifted.get('centerX', 0) - centered.get('centerX', 0)
    checks.append({
        'name': 'Slider fine-tunes around original position (positionX=80)',
        'pass': 'error' not in shifted
        and abs(delta - FINE_TUNE_EXPECTED) <= TOLERANCE
        and abs(shifted.get('centerY', 0) - EXPECTED_CENTER_Y) <= TOLERANCE,
        'value': {'shifted': shifted, 'deltaX': round(delta, 4)},
        'expected': {'deltaX': FINE_TUNE_EXPECTED},
    })
    checks.append({'name': 'No console errors', 'pass': not console_errors, 'value': console_errors[:5]})

    passed = all(check['pass'] for check in checks)
    print(json.dumps({'base': base, 'pass': passed, 'checks': checks}, indent=2, ensure_ascii=False))
    return 0 if passed else 1


if __name__ == '__main__':
    sys.exit(main())
