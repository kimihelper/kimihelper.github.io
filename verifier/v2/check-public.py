"""Verifier v2 — 公開網址完整驗收（人物位置錨點版）。

對 https://kimihelper.github.io/ 完成：
1. 冷啟動非空白（roamoReady + 首屏文字）。
2. 範例照片真實 IMG.LY 去背 → 合成（桌面與 375px 手機）。
3. 真實去背主體位置驗證：以去背 PNG 的 alpha bounding box 中心為期望值，
   用合成純色背景量測 compose 輸出的主體中心，確認位置保留。
4. 景點切換（羅馬）、亮度 +5、去背主體檢視、65% 比較、JPG 下載（1440×1800）。
5. 375／430／768／1024／1440 響應式：無橫向溢出、六景點、觸控目標 ≥44px。
6. 全程無 Console error、無 /api/ 請求。

用法：python3 verifier/v2/check-public.py [base-url]
"""
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://kimihelper.github.io/'
ROOT = Path(__file__).resolve().parent
PROFILE = '/tmp/roamo-verify-profile'
RESULT = {'base': BASE, 'checks': [], 'consoleErrors': [], 'requestFailures': [], 'apiRequests': []}

ANCHOR_JS = """
async () => {
  const { composeTravelPhoto } = await import('/static/composition.js')
  const cutout = document.querySelector('.cutout-photo')
  if (!cutout) return { error: 'cutout image missing' }
  const blob = await (await fetch(cutout.src)).blob()
  const bitmap = await createImageBitmap(blob)
  const probe = document.createElement('canvas')
  probe.width = bitmap.width
  probe.height = bitmap.height
  const pctx = probe.getContext('2d', { willReadFrequently: true })
  pctx.drawImage(bitmap, 0, 0)
  const src = pctx.getImageData(0, 0, probe.width, probe.height).data
  let left = probe.width, top = probe.height, right = -1, bottom = -1
  for (let y = 0; y < probe.height; y += 1) {
    for (let x = 0; x < probe.width; x += 1) {
      if (src[(y * probe.width + x) * 4 + 3] > 6) {
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
  }
  if (right < left) return { error: 'no alpha subject in cutout' }
  const expected = { centerX: (left + (right - left + 1) / 2) / probe.width, centerY: (top + (bottom - top + 1) / 2) / probe.height }

  const bg = document.createElement('canvas')
  bg.width = 1440
  bg.height = 1800
  const bctx = bg.getContext('2d')
  bctx.fillStyle = 'rgb(255, 0, 255)'
  bctx.fillRect(0, 0, bg.width, bg.height)
  const composed = await composeTravelPhoto(blob, { image: bg.toDataURL('image/png'), brightness: 1, saturation: 1, temperature: 0 }, { scale: 85, positionX: 50, light: 0, warmth: 0 })
  const outBitmap = await createImageBitmap(composed)
  const out = document.createElement('canvas')
  out.width = outBitmap.width
  out.height = outBitmap.height
  const octx = out.getContext('2d', { willReadFrequently: true })
  octx.drawImage(outBitmap, 0, 0)
  const pixels = octx.getImageData(0, 0, out.width, out.height).data
  let minX = out.width, maxX = -1, minY = out.height, maxY = -1, count = 0
  for (let y = 0; y < out.height; y += 1) {
    for (let x = 0; x < out.width; x += 1) {
      const i = (y * out.width + x) * 4
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2]
      const distance = Math.sqrt((r - 255) ** 2 + g ** 2 + (b - 255) ** 2)
      if (distance > 90 && g > 25) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
        count += 1
      }
    }
  }
  if (count < 5000) return { error: 'subject not found in composed output', count }
  return { expected, measured: { centerX: (minX + maxX + 1) / 2 / out.width, centerY: (minY + maxY + 1) / 2 / out.height }, count }
}
"""

LAYOUT_JS = """
() => {
  const overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth
  const destinations = document.querySelectorAll('.destination-card').length
  const small = []
  document.querySelectorAll('button, a, input, [role="button"]').forEach((el) => {
    const rect = el.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0 && rect.height < 44 && !el.closest('.sr-only')) {
      small.push(`${el.tagName}.${el.className} ${Math.round(rect.width)}x${Math.round(rect.height)}`)
    }
  })
  return { overflow, destinations, smallTargets: small.slice(0, 8) }
}
"""


def check(name, passed, **extra):
    RESULT['checks'].append({'name': name, 'pass': bool(passed), **extra})
    print(('PASS ' if passed else 'FAIL ') + name, flush=True)


def wire(page, tag):
    page.on('console', lambda msg: RESULT['consoleErrors'].append(f'{tag}: {msg.text}') if msg.type == 'error' else None)
    page.on('requestfailed', lambda req: RESULT['requestFailures'].append(f'{tag}: {req.url[:120]}'))
    page.on('request', lambda req: RESULT['apiRequests'].append(req.url) if '/api/' in req.url else None)


def full_flow(pw, width, height, tag, screenshot_prefix):
    context = pw.chromium.launch_persistent_context(
        PROFILE,
        headless=True,
        viewport={'width': width, 'height': height},
        accept_downloads=True,
    )
    page = context.pages[0] if context.pages else context.new_page()
    wire(page, tag)
    page.goto(BASE, wait_until='domcontentloaded')
    page.wait_for_function("document.documentElement.dataset.roamoReady === 'true'", timeout=60000)
    page.wait_for_timeout(1500)
    heading = page.locator('h1').first.inner_text()
    check(f'{tag} cold start non-blank', bool(heading.strip()), heading=heading)
    if width >= 1024:
        page.screenshot(path=str(ROOT / f'{screenshot_prefix}-home.png'))

    page.locator('button[data-action="sample"]').first.click()
    page.wait_for_selector('.file-row', timeout=60000)
    page.locator('button[data-action="start"]').first.click()
    page.wait_for_selector('.download-button', timeout=600000)
    check(f'{tag} real segmentation + compose', True)
    page.wait_for_timeout(800)
    page.screenshot(path=str(ROOT / f'{screenshot_prefix}-result.png'))

    page.locator('[data-mode="cutout"]').click()
    page.wait_for_selector('.cutout-photo', timeout=15000)
    page.wait_for_timeout(500)
    anchor = page.evaluate(ANCHOR_JS)
    if 'error' in anchor:
        check(f'{tag} subject keeps original position', False, detail=anchor)
    else:
        dx = abs(anchor['measured']['centerX'] - anchor['expected']['centerX'])
        dy = abs(anchor['measured']['centerY'] - anchor['expected']['centerY'])
        check(f'{tag} subject keeps original position', dx <= 0.04 and dy <= 0.04,
              expected=anchor['expected'], measured=anchor['measured'], delta={'x': round(dx, 4), 'y': round(dy, 4)})

    page.locator('[data-mode="result"]').click()
    page.locator('[data-destination="rome"]').click()
    page.wait_for_timeout(2500)
    page.evaluate("""() => {
      const input = document.querySelector('[data-setting="light"]')
      input.value = 5
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }""")
    page.wait_for_timeout(2500)
    page.evaluate("""() => {
      const input = document.querySelector('.compare-range')
      input.value = 65
      input.dispatchEvent(new Event('input', { bubbles: true }))
    }""")
    page.wait_for_timeout(500)
    page.screenshot(path=str(ROOT / f'{screenshot_prefix}-rome.png'))

    with page.expect_download(timeout=30000) as download_info:
        page.locator('.download-button').click()
    download = download_info.value
    target = ROOT / f'{screenshot_prefix}-download.jpg'
    download.save_as(str(target))
    check(f'{tag} download', target.exists() and target.stat().st_size > 50000,
          filename=download.suggested_filename, size=target.stat().st_size if target.exists() else 0)
    context.close()
    return target


def responsive_sweep(pw):
    for width in [375, 430, 768, 1024, 1440]:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={'width': width, 'height': 900})
        wire(page, f'r{width}')
        page.goto(BASE, wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.roamoReady === 'true'", timeout=60000)
        page.wait_for_timeout(1200)
        layout = page.evaluate(LAYOUT_JS)
        check(f'responsive {width}px', layout['overflow'] <= 1 and layout['destinations'] == 6 and not layout['smallTargets'], **layout)
        browser.close()


def main() -> int:
    started = time.time()
    with sync_playwright() as pw:
        desktop_download = full_flow(pw, 1440, 900, 'desktop', 'public-anchor-desktop')
        mobile_download = full_flow(pw, 375, 812, 'mobile375', 'public-anchor-mobile-375')
        responsive_sweep(pw)

    from PIL import Image
    for label, path in [('desktop', desktop_download), ('mobile375', mobile_download)]:
        try:
            with Image.open(path) as img:
                check(f'{label} download is 1440x1800 JPEG', img.format == 'JPEG' and img.size == (1440, 1800), format=img.format, size=list(img.size))
        except Exception as error:
            check(f'{label} download is 1440x1800 JPEG', False, error=str(error))

    check('no console errors', not RESULT['consoleErrors'], value=RESULT['consoleErrors'][:5])
    check('no unexpected request failures', not RESULT['requestFailures'], value=RESULT['requestFailures'][:5])
    check('no /api/ requests', not RESULT['apiRequests'], value=RESULT['apiRequests'][:5])

    RESULT['pass'] = all(c['pass'] for c in RESULT['checks'])
    RESULT['durationSec'] = round(time.time() - started, 1)
    print(json.dumps({'pass': RESULT['pass'], 'durationSec': RESULT['durationSec']}, ensure_ascii=False))
    return 0 if RESULT['pass'] else 1


if __name__ == '__main__':
    code = main()
    log = ROOT.parent / 'runs' / 'v2.jsonl'
    entry = {
        'timestamp': __import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat().replace('+00:00', 'Z'),
        'version': 'v2-anchor-public',
        'command': f'python3 verifier/v2/check-public.py {BASE}',
        'exitCode': code,
        **RESULT,
    }
    with open(log, 'a') as fh:
        fh.write(json.dumps(entry, ensure_ascii=False) + '\n')
    sys.exit(code)
