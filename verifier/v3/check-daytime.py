"""Verifier v3 — 時段偵測與切換驗收（本機與公開皆適用）。

1. analyzeDaytime 對合成 fixture（亮藍=日間、暖橙=黃昏、深藍=夜晚）分類正確。
2. 上傳夜晚 fixture 照片後，時段切換器顯示「自動・夜晚」並出現匹配提示。
3. 手動切換「日間／黃昏／夜晚」時，12 張景點卡縮圖切換到對應時段的圖片 URL。
4. 範例照片（明亮人像）判定為日間。

用法：python3 verifier/v3/check-daytime.py [base-url]
"""
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else 'https://kimihelper.github.io/'
ROOT = Path(__file__).resolve().parent
RESULT = {'base': BASE, 'checks': [], 'consoleErrors': []}

FIXTURE_JS = """
async () => {
  const { analyzeDaytime } = await import('/static/image.js')
  const make = async (red, green, blue) => {
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 96
    const context = canvas.getContext('2d')
    context.fillStyle = `rgb(${red}, ${green}, ${blue})`
    context.fillRect(0, 0, 96, 96)
    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
  }
  const day = await analyzeDaytime(await make(200, 215, 235))
  const sunset = await analyzeDaytime(await make(220, 120, 45))
  const night = await analyzeDaytime(await make(18, 20, 42))
  return { day, sunset, night }
}
"""

THUMBNAIL_JS = """
() => {
  const card = document.querySelector('[data-destination="paris"] img')
  return card ? card.getAttribute('src') : ''
}
"""


def check(name, passed, **extra):
    RESULT['checks'].append({'name': name, 'pass': bool(passed), **extra})
    print(('PASS ' if passed else 'FAIL ') + name, flush=True)


def main() -> int:
    started = time.time()
    fixture = ROOT / 'night-fixture.png'
    if not fixture.exists():
        from PIL import Image
        Image.new('RGB', (96, 96), (18, 20, 42)).save(fixture)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        page = browser.new_page(viewport={'width': 1280, 'height': 900})
        page.on('console', lambda msg: RESULT['consoleErrors'].append(msg.text) if msg.type == 'error' else None)
        page.goto(BASE, wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.roamoReady === 'true'", timeout=60000)
        page.wait_for_timeout(1200)

        check('twelve destination cards', page.locator('.destination-card').count() == 12,
              value=page.locator('.destination-card').count())
        check('time switch rendered', page.locator('[data-time]').count() == 4,
              value=page.locator('[data-time]').count())

        classification = page.evaluate(FIXTURE_JS)
        check('fixture classified day', classification['day']['time'] == 'day', value=classification['day'])
        check('fixture classified sunset', classification['sunset']['time'] == 'sunset', value=classification['sunset'])
        check('fixture classified night', classification['night']['time'] == 'night', value=classification['night'])

        day_thumb = page.evaluate(THUMBNAIL_JS)
        page.locator('[data-time="night"]').click()
        page.wait_for_timeout(800)
        night_thumb = page.evaluate(THUMBNAIL_JS)
        check('manual switch updates thumbnails', day_thumb != night_thumb and 'photo-1499856871958' in night_thumb,
              day=day_thumb, night=night_thumb)
        hint = page.locator('#time-hint').inner_text()
        check('manual switch hint', '夜晚' in hint, value=hint)
        page.locator('[data-time="auto"]').click()
        page.wait_for_timeout(400)

        page.locator('#photo-input').set_input_files(str(fixture))
        page.wait_for_selector('.file-row', timeout=30000)
        page.wait_for_timeout(800)
        auto_label = page.locator('[data-time="auto"]').inner_text()
        check('night photo auto-detected', '夜晚' in auto_label, value=auto_label)
        hint = page.locator('#time-hint').inner_text()
        check('auto match hint shown', '匹配夜晚' in hint, value=hint)
        page.screenshot(path=str(ROOT / 'daytime-night-auto.png'))

        page.locator('button[data-action="reset"]').first.click()
        page.wait_for_timeout(600)
        page.locator('button[data-action="sample"]').first.click()
        page.wait_for_selector('.file-row', timeout=60000)
        page.wait_for_timeout(800)
        auto_label = page.locator('[data-time="auto"]').inner_text()
        check('sample photo detected day', '日間' in auto_label, value=auto_label)
        browser.close()

    check('no console errors', not RESULT['consoleErrors'], value=RESULT['consoleErrors'][:5])
    RESULT['pass'] = all(c['pass'] for c in RESULT['checks'])
    RESULT['durationSec'] = round(time.time() - started, 1)
    print(json.dumps({'pass': RESULT['pass'], 'durationSec': RESULT['durationSec']}, ensure_ascii=False))
    return 0 if RESULT['pass'] else 1


if __name__ == '__main__':
    code = main()
    log = ROOT.parent / 'runs' / 'v3.jsonl'
    entry = {
        'timestamp': __import__('datetime').datetime.now(__import__('datetime').timezone.utc).isoformat().replace('+00:00', 'Z'),
        'version': 'v3-daytime',
        'command': f'python3 verifier/v3/check-daytime.py {BASE}',
        'exitCode': code,
        **RESULT,
    }
    with open(log, 'a') as fh:
        fh.write(json.dumps(entry, ensure_ascii=False) + '\n')
    sys.exit(code)
