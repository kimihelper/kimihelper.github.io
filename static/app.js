import { DESTINATIONS, TIME_SLOTS } from '/static/destinations.js'
import { analyzeDaytime, loadSamplePhoto, prepareImage } from '/static/image.js'
import { composeTravelPhoto } from '/static/composition.js'

const DEFAULT_SETTINGS = { scale: 85, positionX: 50, light: 0, warmth: 0 }
const root = document.querySelector('#root')
const state = {
  sourceFile: null,
  originalUrl: null,
  foregroundBlob: null,
  foregroundUrl: null,
  resultUrl: null,
  destinationId: 'paris',
  timeChoice: 'auto',
  detectedTime: null,
  settings: { ...DEFAULT_SETTINGS },
  status: 'idle',
  progress: 0,
  statusText: '',
  error: '',
  notice: '',
  mode: 'result',
  compare: 50,
  dragging: false,
}
let operation = 0
let composeAbort = null
let adjustTimer = null
let noticeTimer = null

const destination = () => DESTINATIONS.find((item) => item.id === state.destinationId)
const slotLabel = (id) => TIME_SLOTS.find((slot) => slot.id === id)?.label || ''
const activeTime = () => (state.timeChoice === 'auto' ? state.detectedTime || 'day' : state.timeChoice)
const activeVariant = () => destination().variants[activeTime()] || destination().variants.day
const busy = () => state.status === 'segmenting' || state.status === 'composing'
const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;',
}[character]))
const setObjectUrl = (key, value) => {
  if (state[key] && state[key] !== value) URL.revokeObjectURL(state[key])
  state[key] = value
}

root.innerHTML = `
  <div class="app-shell">
    <a class="skip-link" href="#studio">跳至相片工作室</a>
    <header class="app-header">
      <button class="brand" data-action="reset" aria-label="旅刻 ROAMO 首頁">
        <img src="/icon.svg" alt="" width="29" height="29" style="width:29px;height:29px" />
        <span><strong>旅刻</strong><small>ROAMO</small></span>
      </button>
      <div class="header-steps" aria-label="操作步驟">
        <span data-step="0">1上傳照片</span><i></i>
        <span data-step="1">2選擇風景</span><i></i>
        <span data-step="2">3自然合成</span>
      </div>
      <button class="guide-button" data-action="guide" aria-label="使用指南"><b aria-hidden="true">i</b><span>使用指南</span></button>
    </header>
    <main class="studio" id="studio">
      <section class="canvas-column">
        <div class="studio-intro">
          <div><span class="eyebrow">YOUR NEXT CHAPTER</span><h1>把日常，放進遠方。</h1></div>
          <p>不是貼上風景，<br />而是讓你真的站在光裡。</p>
        </div>
        <section class="preview-shell" aria-label="照片預覽" id="preview-shell">
          <div class="preview-topbar">
            <div class="view-tabs" aria-label="預覽模式">
              <button data-mode="result">合成效果</button>
              <button data-mode="original">原圖</button>
              <button data-mode="cutout">去背主體</button>
            </div>
            <span class="preview-format">4 : 5&nbsp;&nbsp;·&nbsp;&nbsp;HD</span>
          </div>
          <div class="preview-stage" id="preview-stage"></div>
          <div class="preview-footer" id="preview-footer"></div>
        </section>
      </section>
      <aside class="control-column" aria-label="照片合成設定">
        <section class="control-section upload-section">
          <div class="section-heading"><span>01</span><h2>你的照片</h2><div id="clear-container"></div></div>
          <input id="photo-input" class="sr-only" type="file" accept="image/jpeg,image/png,image/webp" />
          <div id="upload-content"></div>
        </section>
        <section class="control-section destination-section">
          <div class="section-heading"><span>02</span><h2>選擇下一站</h2><small>${DESTINATIONS.length} 個精選景點 × 三種時段</small></div>
          <div class="time-switch" role="group" aria-label="景點時段">
            <button data-time="auto" aria-pressed="true">自動</button>
            ${TIME_SLOTS.map((slot) => `<button data-time="${slot.id}" aria-pressed="false">${slot.label}</button>`).join('')}
          </div>
          <p class="time-hint" id="time-hint"></p>
          <div class="destination-grid">
            ${DESTINATIONS.map((item) => `
              <button class="destination-card" data-destination="${item.id}" aria-pressed="false">
                <img src="${item.variants.day.thumbnail}" alt="" loading="lazy" />
                <span class="destination-overlay"></span>
                <span class="destination-copy"><strong>${item.city}</strong><small>${item.name}</small></span>
                <span class="selected-check" style="display:none">✓</span>
              </button>`).join('')}
          </div>
          <div class="destination-detail"><span aria-hidden="true">⌖</span><p><strong id="destination-light"></strong><span id="destination-description"></span></p></div>
        </section>
        <section class="control-section light-section">
          <div class="section-heading"><span>03</span><h2>融入現場光線</h2><small>滑桿</small></div>
          <label class="setting-slider"><span><strong>人物大小</strong><output data-output="scale"></output></span><input data-setting="scale" type="range" min="60" max="140" /></label>
          <label class="setting-slider"><span><strong>水平微調</strong><output data-output="positionX"></output></span><input data-setting="positionX" type="range" min="20" max="80" /></label>
          <label class="setting-slider"><span><strong>主體亮度</strong><output data-output="light"></output></span><input data-setting="light" type="range" min="-30" max="30" /></label>
          <label class="setting-slider"><span><strong>色溫</strong><output data-output="warmth"></output></span><input data-setting="warmth" type="range" min="-30" max="30" /><small><i>冷</i><i>暖</i></small></label>
        </section>
        <div id="error-container"></div>
        <div class="compose-actions" id="compose-actions"></div>
      </aside>
    </main>
    <div id="toast-container"></div>
    <footer class="app-footer"><span>旅刻 ROAMO</span><p>把想念的遠方，變成今天的相片。</p><span>TRAVEL IN A NEW LIGHT</span></footer>
    <div id="guide-container"></div>
  </div>`

const elements = {
  input: document.querySelector('#photo-input'),
  shell: document.querySelector('#preview-shell'),
  stage: document.querySelector('#preview-stage'),
  footer: document.querySelector('#preview-footer'),
  upload: document.querySelector('#upload-content'),
  clear: document.querySelector('#clear-container'),
  actions: document.querySelector('#compose-actions'),
  error: document.querySelector('#error-container'),
  toast: document.querySelector('#toast-container'),
  guide: document.querySelector('#guide-container'),
}

function renderPreview() {
  const current = destination()
  const variant = activeVariant()
  const activeMode = state.mode === 'result' && !state.resultUrl ? 'original' : state.mode
  document.querySelectorAll('[data-mode]').forEach((button) => {
    const mode = button.dataset.mode
    button.classList.toggle('active', mode === activeMode)
    button.disabled = (mode === 'result' && !state.resultUrl) || (mode === 'original' && !state.originalUrl) || (mode === 'cutout' && !state.foregroundUrl)
  })
  elements.stage.className = `preview-stage ${activeMode === 'cutout' ? 'checkerboard' : ''}`
  let content = ''
  if (!state.originalUrl) {
    content += `
      <img class="empty-destination" src="${variant.image}" alt="${current.city}${current.name}" />
      <div class="empty-shade"></div>
      <div class="empty-location"><span>${current.country} · ${current.region}</span><h2>${current.city}</h2><p>${current.description}</p></div>
      <div class="empty-upload"><span class="upload-orbit" aria-hidden="true">↑</span>
        <h3>你的旅程，從一張照片開始</h3><p>拖放照片到這裡，或從裝置選擇</p>
        <div class="empty-actions"><button class="button-primary" data-action="upload">上傳照片</button><button class="button-text" data-action="sample">先用範例體驗 →</button></div>
        <small>JPG、PNG、WebP · 最大 12 MB</small>
      </div>`
  } else if (activeMode === 'original') {
    content += `<img class="photo-contain" src="${state.originalUrl}" alt="上傳的原始照片" />`
  } else if (activeMode === 'cutout' && state.foregroundUrl) {
    content += `<img class="photo-contain cutout-photo" src="${state.foregroundUrl}" alt="去背後的主體" />`
  } else if (activeMode === 'result' && state.resultUrl) {
    content += `
      <img class="photo-contain result-base" src="${state.resultUrl}" alt="在${current.city}的合成旅遊照" />
      <div class="compare-original" style="clip-path:inset(0 ${100 - state.compare}% 0 0)"><img class="photo-contain" src="${state.originalUrl}" alt="合成前原圖" /></div>
      <div class="compare-line" style="left:${state.compare}%" aria-hidden="true"><span>‹ ›</span></div>
      <span class="compare-label before">BEFORE</span><span class="compare-label after">AFTER</span>
      <input class="compare-range" type="range" min="0" max="100" value="${state.compare}" aria-label="拖曳比較原圖與合成效果" />`
  }
  if (busy()) {
    content += `
      <div class="processing-overlay" role="status" aria-live="polite">
        <div class="processing-mark spin" aria-hidden="true">◌</div><span class="processing-kicker">ROAMO IMAGE ENGINE</span>
        <h3>${state.status === 'segmenting' ? '正在分離主體' : '正在融入現場光線'}</h3><p>${escapeHtml(state.statusText)}</p>
        <div class="processing-track ${state.status === 'composing' ? 'indeterminate' : ''}"><span style="width:${Math.max(4, state.progress)}%"></span></div>
        ${state.status === 'segmenting' && state.progress > 0 ? `<strong>${Math.round(state.progress)}%</strong>` : ''}
      </div>`
  }
  if (state.dragging) content += '<div class="drop-message">放開以上傳照片</div>'
  elements.stage.innerHTML = content
  elements.shell.classList.toggle('is-dragging', state.dragging)
  elements.footer.innerHTML = `
    <div><span class="live-dot"></span><span>${state.resultUrl ? '合成完成' : state.originalUrl ? '準備合成' : '等待照片'}</span></div>
    <p>${current.coordinates}</p>${state.resultUrl ? '<span class="ai-note">光色已匹配</span>' : ''}`
}

function renderUpload() {
  elements.clear.innerHTML = state.sourceFile ? '<button class="icon-button" data-action="reset" aria-label="清除照片">×</button>' : ''
  elements.upload.innerHTML = state.sourceFile ? `
    <div class="file-row"><img src="${state.originalUrl}" alt="照片縮圖" /><div><strong>${escapeHtml(state.sourceFile.name)}</strong><span>已就緒 · 裝置端去背</span></div><button class="icon-button" data-action="upload" aria-label="更換照片">換</button></div>` : `
    <button class="compact-upload" data-action="upload"><span><strong>選擇照片</strong><small>清晰的人像或主體效果最好</small></span><b style="margin-left:auto">→</b></button>`
}

function renderDestinations() {
  const current = destination()
  const time = activeTime()
  const variant = current.variants[time] || current.variants.day
  document.querySelectorAll('[data-destination]').forEach((button) => {
    const item = DESTINATIONS.find((entry) => entry.id === button.dataset.destination)
    const selected = button.dataset.destination === state.destinationId
    button.classList.toggle('selected', selected)
    button.setAttribute('aria-pressed', String(selected))
    button.disabled = state.status === 'segmenting'
    button.querySelector('.selected-check').style.display = selected ? 'grid' : 'none'
    const thumbnail = item ? (item.variants[time] || item.variants.day).thumbnail : ''
    const image = button.querySelector('img')
    if (thumbnail && image.getAttribute('src') !== thumbnail) image.src = thumbnail
  })
  document.querySelectorAll('[data-time]').forEach((button) => {
    const active = button.dataset.time === state.timeChoice
    button.classList.toggle('active', active)
    button.setAttribute('aria-pressed', String(active))
    button.disabled = state.status === 'segmenting'
    if (button.dataset.time === 'auto') {
      button.textContent = state.detectedTime ? `自動・${slotLabel(state.detectedTime)}` : '自動'
    }
  })
  document.querySelector('#time-hint').textContent = state.timeChoice === 'auto'
    ? state.detectedTime
      ? `已按原圖光線匹配${slotLabel(state.detectedTime)}景點照，可手動切換`
      : '上傳照片後，會按原圖光線自動匹配時段'
    : `全部景點已切換至${slotLabel(state.timeChoice)}時段`
  document.querySelector('#destination-light').textContent = `${variant.lightLabel}・${slotLabel(time)}`
  document.querySelector('#destination-description').textContent = current.description
}

function renderSettings() {
  const ranges = {
    scale: { min: 60, max: 140, unit: `${state.settings.scale}%`, disabled: state.status === 'segmenting' },
    positionX: { min: 20, max: 80, unit: state.settings.positionX === 50 ? '原位' : state.settings.positionX > 50 ? `右移 ${state.settings.positionX - 50}` : `左移 ${50 - state.settings.positionX}`, disabled: state.status === 'segmenting' },
    light: { min: -30, max: 30, unit: state.settings.light > 0 ? `+${state.settings.light}` : String(state.settings.light), disabled: state.status === 'segmenting' },
    warmth: { min: -30, max: 30, unit: state.settings.warmth > 0 ? `+${state.settings.warmth}` : String(state.settings.warmth), disabled: busy() },
  }
  Object.entries(ranges).forEach(([key, config]) => {
    const input = document.querySelector(`[data-setting="${key}"]`)
    input.value = state.settings[key]
    input.disabled = config.disabled
    input.style.setProperty('--range-progress', `${((state.settings[key] - config.min) / (config.max - config.min)) * 100}%`)
    document.querySelector(`[data-output="${key}"]`).textContent = config.unit
  })
}

function renderActions() {
  elements.actions.innerHTML = state.resultUrl ? `
    <a class="button-primary download-button" href="${state.resultUrl}" download="旅刻-${destination().city}.jpg">下載旅遊照<span>JPG · 1440 × 1800</span></a>
    <button class="button-secondary" data-action="start" ${busy() ? 'disabled' : ''}>重新去背合成</button>
    <p>去背與合成於裝置端完成，照片不作保存</p>` : `
    <button class="button-primary compose-button" data-action="start" ${!state.sourceFile || busy() ? 'disabled' : ''}>${busy() ? '正在製作旅程…' : '開始自然合成'}</button>
    <p>去背與合成於裝置端完成，照片不作保存</p>`
}

function renderMessages() {
  elements.error.innerHTML = state.error ? `<div class="error-message" role="alert"><p>${escapeHtml(state.error)}</p><button data-action="dismiss-error" aria-label="關閉錯誤訊息">×</button></div>` : ''
  elements.toast.innerHTML = state.notice ? `<div class="toast" role="status">✓ ${escapeHtml(state.notice)}</div>` : ''
  const steps = [
    { complete: Boolean(state.sourceFile), active: !state.sourceFile, label: '上傳照片' },
    { complete: Boolean(state.foregroundBlob), active: Boolean(state.sourceFile && !state.foregroundBlob), label: '選擇風景' },
    { complete: Boolean(state.resultUrl), active: Boolean(state.foregroundBlob && !state.resultUrl), label: '自然合成' },
  ]
  document.querySelectorAll('[data-step]').forEach((element, index) => {
    const step = steps[index]
    element.className = step.complete ? 'complete' : step.active ? 'active' : ''
    element.textContent = `${step.complete ? '✓' : index + 1}${step.label}`
  })
}

function update() {
  renderPreview()
  renderUpload()
  renderDestinations()
  renderSettings()
  renderActions()
  renderMessages()
}

function showNotice(message) {
  state.notice = message
  renderMessages()
  if (noticeTimer) clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => { state.notice = ''; renderMessages() }, 3200)
}

async function compose(blob, nextDestination = state.destinationId, nextSettings = state.settings) {
  composeAbort?.abort()
  const controller = new AbortController()
  composeAbort = controller
  const currentOperation = ++operation
  state.status = 'composing'
  state.progress = 82
  state.statusText = '匹配色溫、柔化邊緣，並補上自然接觸陰影'
  state.error = ''
  update()
  try {
    const nextDestinationData = DESTINATIONS.find((item) => item.id === nextDestination)
    if (!nextDestinationData) throw new Error('找不到所選景點，請重新選擇。')
    const time = activeTime()
    const variantData = nextDestinationData.variants[time] || nextDestinationData.variants.day
    const result = await composeTravelPhoto(blob, { ...nextDestinationData, ...variantData }, nextSettings, controller.signal)
    if (currentOperation !== operation) return
    setObjectUrl('resultUrl', URL.createObjectURL(result))
    state.progress = 100
    state.status = 'done'
    state.statusText = ''
    state.mode = 'result'
    update()
    showNotice(`已完成${nextDestinationData.city}旅遊照（${slotLabel(time)}）`)
  } catch (reason) {
    if (reason instanceof DOMException && reason.name === 'AbortError') return
    if (currentOperation !== operation) return
    state.status = 'error'
    state.error = reason instanceof Error ? reason.message : '合成失敗，請再試一次。'
    update()
  }
}

async function runSegmentation() {
  if (!state.sourceFile) {
    state.error = '請先上傳一張照片。'
    update()
    return
  }
  const currentOperation = ++operation
  state.status = 'segmenting'
  state.progress = 3
  state.statusText = '首次使用需載入約 80 MB 高精度去背模型，之後會自動快取'
  state.error = ''
  setObjectUrl('resultUrl', null)
  update()
  try {
    const { removeBackground } = await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.7.0/dist/index.mjs')
    const blob = await removeBackground(state.sourceFile, {
      model: 'isnet_fp16', device: 'cpu', proxyToWorker: false, debug: false,
      output: { format: 'image/png', quality: 1 },
      progress: (key, current, total) => {
        if (currentOperation !== operation || total <= 0) return
        state.progress = Math.min(64, 8 + (current / total) * 56)
        state.statusText = key.includes('onnx') ? '正在載入去背模型，完成後會自動分析主體' : '正在準備裝置端去背引擎'
        renderPreview()
      },
    })
    if (currentOperation !== operation) return
    state.foregroundBlob = blob
    setObjectUrl('foregroundUrl', URL.createObjectURL(blob))
    await compose(blob)
  } catch (reason) {
    if (currentOperation !== operation) return
    state.status = 'error'
    state.error = reason instanceof Error ? `去背未完成：${reason.message}` : '去背未完成，請稍後重試。'
    update()
  }
}

async function acceptFile(file) {
  operation += 1
  composeAbort?.abort()
  state.error = ''
  state.notice = ''
  try {
    const prepared = await prepareImage(file)
    state.sourceFile = prepared
    setObjectUrl('originalUrl', URL.createObjectURL(prepared))
    state.foregroundBlob = null
    setObjectUrl('foregroundUrl', null)
    setObjectUrl('resultUrl', null)
    state.status = 'idle'
    state.progress = 0
    state.mode = 'result'
    try {
      const analysis = await analyzeDaytime(prepared)
      state.detectedTime = analysis.time
    } catch {
      state.detectedTime = 'day'
    }
    update()
    if (state.timeChoice === 'auto') showNotice(`原圖偏向${slotLabel(state.detectedTime)}光線，已自動匹配景點照`)
  } catch (reason) {
    state.error = reason instanceof Error ? reason.message : '照片讀取失敗。'
    update()
  }
}

function reset() {
  operation += 1
  composeAbort?.abort()
  if (adjustTimer) clearTimeout(adjustTimer)
  state.sourceFile = null
  setObjectUrl('originalUrl', null)
  state.foregroundBlob = null
  setObjectUrl('foregroundUrl', null)
  setObjectUrl('resultUrl', null)
  state.status = 'idle'
  state.progress = 0
  state.settings = { ...DEFAULT_SETTINGS }
  state.timeChoice = 'auto'
  state.detectedTime = null
  state.error = ''
  state.notice = ''
  state.mode = 'result'
  elements.input.value = ''
  update()
}

function chooseTime(time) {
  if (time !== 'auto' && !TIME_SLOTS.some((slot) => slot.id === time)) return
  if (state.timeChoice === time) return
  state.timeChoice = time
  update()
  if (state.foregroundBlob && state.resultUrl) void compose(state.foregroundBlob, state.destinationId, state.settings)
}

function chooseDestination(id) {
  if (!DESTINATIONS.some((item) => item.id === id)) return
  state.destinationId = id
  update()
  if (state.foregroundBlob && state.resultUrl) void compose(state.foregroundBlob, id, state.settings)
}

function updateSetting(key, value) {
  state.settings = { ...state.settings, [key]: value }
  renderSettings()
  if (state.foregroundBlob && state.resultUrl) {
    if (adjustTimer) clearTimeout(adjustTimer)
    adjustTimer = setTimeout(() => void compose(state.foregroundBlob, state.destinationId, state.settings), 450)
  }
}

function openGuide() {
  elements.guide.innerHTML = `
    <div class="guide-overlay">
      <section class="guide-dialog" role="dialog" aria-modal="true" aria-labelledby="guide-title">
        <button class="dialog-close" data-action="close-guide" aria-label="關閉使用指南" autofocus>×</button>
        <header><h2 id="guide-title">三個步驟，抵達下一站</h2><p>讓人物與風景分享同一束光。</p></header>
        <ol class="guide-list">
          <li><span>01</span><div><strong>選一張主體清晰的照片</strong><p>半身或全身照效果最好；避免主體過小、背光或與背景顏色太接近。</p></div></li>
          <li><span>02</span><div><strong>選擇想去的旅遊景點</strong><p>十二個目的地各有日間、黃昏、夜晚三張照片；上傳後會按原圖光線自動匹配時段，也可手動切換。首次去背需下載模型，請保持網絡連線。</p></div></li>
          <li><span>03</span><div><strong>微調並下載</strong><p>人物維持原圖位置，可微調水平、大小、亮度與色溫，拖曳照片上的分界線即可比較前後。</p></div></li>
        </ol>
        <div class="privacy-note"><p><strong>相片私隱</strong>去背、調光及合成全部在你的裝置完成，原圖與成果不會上傳或保存。</p></div>
      </section>
    </div>`
  elements.guide.querySelector('.dialog-close').focus()
}

function closeGuide() {
  elements.guide.innerHTML = ''
  document.querySelector('.guide-button').focus()
}

root.addEventListener('click', (event) => {
  const mode = event.target.closest('[data-mode]')
  if (mode) {
    state.mode = mode.dataset.mode
    renderPreview()
    return
  }
  const card = event.target.closest('[data-destination]')
  if (card) {
    chooseDestination(card.dataset.destination)
    return
  }
  const timeButton = event.target.closest('[data-time]')
  if (timeButton) {
    chooseTime(timeButton.dataset.time)
    return
  }
  const control = event.target.closest('[data-action]')
  if (!control) return
  const action = control.dataset.action
  if (action === 'upload') elements.input.click()
  if (action === 'sample') void loadSamplePhoto().then(acceptFile).catch((reason) => { state.error = reason instanceof Error ? reason.message : '範例照片載入失敗。'; update() })
  if (action === 'start') void runSegmentation()
  if (action === 'reset') reset()
  if (action === 'guide') openGuide()
  if (action === 'close-guide') closeGuide()
  if (action === 'dismiss-error') { state.error = ''; renderMessages() }
})

root.addEventListener('input', (event) => {
  if (event.target.dataset.setting) updateSetting(event.target.dataset.setting, Number(event.target.value))
  if (event.target.classList.contains('compare-range')) {
    state.compare = Number(event.target.value)
    const original = elements.stage.querySelector('.compare-original')
    const line = elements.stage.querySelector('.compare-line')
    if (original) original.style.clipPath = `inset(0 ${100 - state.compare}% 0 0)`
    if (line) line.style.left = `${state.compare}%`
  }
})

elements.input.addEventListener('change', () => {
  const file = elements.input.files?.[0]
  if (file) void acceptFile(file)
})
elements.shell.addEventListener('dragover', (event) => {
  event.preventDefault()
  if (!state.dragging) { state.dragging = true; renderPreview() }
})
elements.shell.addEventListener('dragleave', () => {
  if (state.dragging) { state.dragging = false; renderPreview() }
})
elements.shell.addEventListener('drop', (event) => {
  event.preventDefault()
  state.dragging = false
  const file = event.dataTransfer.files[0]
  if (file) void acceptFile(file)
  else renderPreview()
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && elements.guide.firstChild) closeGuide()
})
elements.guide.addEventListener('click', (event) => {
  if (event.target.classList.contains('guide-overlay')) closeGuide()
})
root.addEventListener('error', (event) => {
  if (event.target instanceof HTMLImageElement && (event.target.classList.contains('empty-destination') || event.target.closest('.destination-card'))) {
    event.target.style.display = 'none'
  }
}, true)

update()
document.documentElement.dataset.roamoReady = 'true'
