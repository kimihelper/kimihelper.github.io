import { useEffect, useRef, useState } from 'react'
import { Aperture, ArrowRight, Check, Download, ImagePlus, Info, LoaderCircle, MapPin, RotateCcw, ShieldCheck, SlidersHorizontal, Trash2, X } from 'lucide-react'
import { DESTINATIONS, type ComposeSettings } from '@contracts/destinations'
import { Preview, type ProcessStatus } from '@/components/Preview'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { loadSamplePhoto, prepareImage } from '@/lib/image'
import { composeTravelPhoto } from '@/lib/composition'

const DEFAULT_SETTINGS: ComposeSettings = { scale: 85, positionX: 50, light: 0, warmth: 0 }

export default function Home() {
  const inputRef = useRef<HTMLInputElement>(null)
  const composeAbort = useRef<AbortController | null>(null)
  const adjustTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const operation = useRef(0)
  const [sourceFile, setSourceFile] = useState<File | null>(null)
  const [originalUrl, setOriginalUrl] = useState<string | null>(null)
  const [foregroundBlob, setForegroundBlob] = useState<Blob | null>(null)
  const [foregroundUrl, setForegroundUrl] = useState<string | null>(null)
  const [resultUrl, setResultUrl] = useState<string | null>(null)
  const [destinationId, setDestinationId] = useState('paris')
  const [settings, setSettings] = useState<ComposeSettings>(DEFAULT_SETTINGS)
  const [status, setStatus] = useState<ProcessStatus>('idle')
  const [progress, setProgress] = useState(0)
  const [statusText, setStatusText] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const destination = DESTINATIONS.find((item) => item.id === destinationId)!
  const busy = status === 'segmenting' || status === 'composing'

  useEffect(() => originalUrl ? () => URL.revokeObjectURL(originalUrl) : undefined, [originalUrl])
  useEffect(() => foregroundUrl ? () => URL.revokeObjectURL(foregroundUrl) : undefined, [foregroundUrl])
  useEffect(() => resultUrl ? () => URL.revokeObjectURL(resultUrl) : undefined, [resultUrl])
  useEffect(() => () => {
    composeAbort.current?.abort()
    if (adjustTimer.current) clearTimeout(adjustTimer.current)
  }, [])

  const compose = async (blob: Blob, nextDestination = destinationId, nextSettings = settings) => {
    composeAbort.current?.abort()
    const controller = new AbortController()
    composeAbort.current = controller
    const currentOperation = ++operation.current
    setStatus('composing')
    setProgress(82)
    setStatusText('匹配色溫、柔化邊緣，並補上自然接觸陰影')
    setError('')

    try {
      const nextDestinationData = DESTINATIONS.find((item) => item.id === nextDestination)
      if (!nextDestinationData) throw new Error('找不到所選景點，請重新選擇。')
      const result = await composeTravelPhoto(blob, nextDestinationData, nextSettings, controller.signal)
      if (currentOperation !== operation.current) return
      setResultUrl(URL.createObjectURL(result))
      setProgress(100)
      setStatus('done')
      setStatusText('')
      setNotice(`已完成${DESTINATIONS.find((item) => item.id === nextDestination)?.city}旅遊照`)
      window.setTimeout(() => setNotice(''), 3200)
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setStatus('error')
      setError(reason instanceof Error ? reason.message : '合成失敗，請再試一次。')
    }
  }

  const runSegmentation = async () => {
    if (!sourceFile) {
      setError('請先上傳一張照片。')
      return
    }
    const currentOperation = ++operation.current
    setStatus('segmenting')
    setProgress(3)
    setStatusText('首次使用需載入約 80 MB 高精度去背模型，之後會自動快取')
    setError('')
    setResultUrl(null)
    try {
      const [{ removeBackground }, { env: onnxEnvironment }] = await Promise.all([
        import('@imgly/background-removal'),
        import('onnxruntime-web'),
      ])
      onnxEnvironment.wasm.wasmPaths = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.21.0/dist/'
      onnxEnvironment.wasm.numThreads = 1
      const blob = await removeBackground(sourceFile, {
        model: 'isnet_fp16',
        device: 'cpu',
        proxyToWorker: true,
        debug: false,
        output: { format: 'image/png', quality: 1 },
        progress: (key, current, total) => {
          if (currentOperation !== operation.current) return
          if (total > 0) {
            setProgress(Math.min(64, 8 + (current / total) * 56))
            setStatusText(key.includes('onnx') ? '正在載入去背模型，完成後會自動分析主體' : '正在準備裝置端去背引擎')
          }
        },
      })
      if (currentOperation !== operation.current) return
      setForegroundBlob(blob)
      setForegroundUrl(URL.createObjectURL(blob))
      await compose(blob)
    } catch (reason) {
      if (currentOperation !== operation.current) return
      setStatus('error')
      setError(reason instanceof Error ? `去背未完成：${reason.message}` : '去背未完成，請檢查網絡後重試。')
    }
  }

  const acceptFile = async (file: File) => {
    operation.current++
    composeAbort.current?.abort()
    setError('')
    setNotice('')
    try {
      const prepared = await prepareImage(file)
      setSourceFile(prepared)
      setOriginalUrl(URL.createObjectURL(prepared))
      setForegroundBlob(null)
      setForegroundUrl(null)
      setResultUrl(null)
      setStatus('idle')
      setProgress(0)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '照片讀取失敗。')
    }
  }

  const reset = () => {
    operation.current++
    composeAbort.current?.abort()
    setSourceFile(null)
    setOriginalUrl(null)
    setForegroundBlob(null)
    setForegroundUrl(null)
    setResultUrl(null)
    setStatus('idle')
    setProgress(0)
    setSettings(DEFAULT_SETTINGS)
    setError('')
    setNotice('')
    if (inputRef.current) inputRef.current.value = ''
  }

  const updateSetting = (key: keyof ComposeSettings, value: number) => {
    const next = { ...settings, [key]: value }
    setSettings(next)
    if (foregroundBlob && resultUrl) {
      if (adjustTimer.current) clearTimeout(adjustTimer.current)
      adjustTimer.current = setTimeout(() => void compose(foregroundBlob, destinationId, next), 450)
    }
  }

  const chooseDestination = (id: string) => {
    setDestinationId(id)
    if (foregroundBlob && resultUrl) void compose(foregroundBlob, id, settings)
  }

  const useSample = async () => {
    try {
      await acceptFile(await loadSamplePhoto())
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '範例照片載入失敗。')
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#studio">跳至相片工作室</a>
      <header className="app-header">
        <button className="brand" onClick={reset} aria-label="旅刻 ROAMO 首頁">
          <Aperture size={27} strokeWidth={1.5} />
          <span><strong>旅刻</strong><small>ROAMO</small></span>
        </button>
        <div className="header-steps" aria-label="操作步驟">
          <span className={sourceFile ? 'complete' : 'active'}>{sourceFile ? <Check size={13} /> : '1'}上傳照片</span>
          <i />
          <span className={foregroundBlob ? 'complete' : sourceFile ? 'active' : ''}>{foregroundBlob ? <Check size={13} /> : '2'}選擇風景</span>
          <i />
          <span className={resultUrl ? 'complete' : foregroundBlob ? 'active' : ''}>{resultUrl ? <Check size={13} /> : '3'}自然合成</span>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <button className="guide-button"><Info size={18} /><span>使用指南</span></button>
          </DialogTrigger>
          <DialogContent className="guide-dialog">
            <DialogHeader>
              <DialogTitle>三個步驟，抵達下一站</DialogTitle>
              <DialogDescription>讓人物與風景分享同一束光。</DialogDescription>
            </DialogHeader>
            <ol className="guide-list">
              <li><span>01</span><div><strong>選一張主體清晰的照片</strong><p>半身或全身照效果最好；避免主體過小、背光或與背景顏色太接近。</p></div></li>
              <li><span>02</span><div><strong>選擇想去的旅遊景點</strong><p>六個目的地都有專屬光色設定。首次去背需下載模型，請保持網絡連線。</p></div></li>
              <li><span>03</span><div><strong>微調並下載</strong><p>人物維持原圖位置，可微調水平、大小、亮度與色溫，拖曳照片上的分界線即可比較前後。</p></div></li>
            </ol>
            <div className="privacy-note"><ShieldCheck size={21} /><p><strong>相片私隱</strong>去背、調光及合成全部在你的裝置完成，原圖與成果不會上傳或保存。</p></div>
          </DialogContent>
        </Dialog>
      </header>

      <main className="studio" id="studio">
        <section className="canvas-column">
          <div className="studio-intro">
            <div>
              <span className="eyebrow">YOUR NEXT CHAPTER</span>
              <h1>把日常，放進遠方。</h1>
            </div>
            <p>不是貼上風景，<br />而是讓你真的站在光裡。</p>
          </div>
          <Preview
            destination={destination}
            originalUrl={originalUrl}
            foregroundUrl={foregroundUrl}
            resultUrl={resultUrl}
            status={status}
            progress={progress}
            statusText={statusText}
            onUpload={() => inputRef.current?.click()}
            onSample={useSample}
            onDrop={(file) => void acceptFile(file)}
          />
        </section>

        <aside className="control-column" aria-label="照片合成設定">
          <section className="control-section upload-section">
            <div className="section-heading"><span>01</span><h2>你的照片</h2>{sourceFile && <button className="icon-button" onClick={reset} aria-label="清除照片"><Trash2 size={17} /></button>}</div>
            <input ref={inputRef} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (file) void acceptFile(file) }} />
            {sourceFile ? (
              <div className="file-row">
                <img src={originalUrl!} alt="照片縮圖" />
                <div><strong>{sourceFile.name}</strong><span>已就緒 · 裝置端去背</span></div>
                <button className="icon-button" onClick={() => inputRef.current?.click()} aria-label="更換照片"><RotateCcw size={17} /></button>
              </div>
            ) : (
              <button className="compact-upload" onClick={() => inputRef.current?.click()}><ImagePlus size={21} /><span><strong>選擇照片</strong><small>清晰的人像或主體效果最好</small></span><ArrowRight size={18} /></button>
            )}
          </section>

          <section className="control-section destination-section">
            <div className="section-heading"><span>02</span><h2>選擇下一站</h2><small>{DESTINATIONS.length} 個精選景點</small></div>
            <div className="destination-grid">
              {DESTINATIONS.map((item) => (
                <button key={item.id} className={`destination-card ${destinationId === item.id ? 'selected' : ''}`} onClick={() => chooseDestination(item.id)} disabled={status === 'segmenting'} aria-pressed={destinationId === item.id}>
                  <img src={item.thumbnail} alt="" loading="lazy" />
                  <span className="destination-overlay" />
                  <span className="destination-copy"><strong>{item.city}</strong><small>{item.name}</small></span>
                  {destinationId === item.id && <span className="selected-check"><Check size={13} /></span>}
                </button>
              ))}
            </div>
            <div className="destination-detail"><MapPin size={15} /><p><strong>{destination.lightLabel}</strong><span>{destination.description}</span></p></div>
          </section>

          <section className="control-section light-section">
            <div className="section-heading"><span>03</span><h2>融入現場光線</h2><SlidersHorizontal size={17} /></div>
            <SettingSlider label="人物大小" value={settings.scale} min={60} max={140} unit={`${settings.scale}%`} onChange={(value) => updateSetting('scale', value)} disabled={status === 'segmenting'} />
            <SettingSlider label="水平微調" value={settings.positionX} min={20} max={80} unit={settings.positionX === 50 ? '原位' : settings.positionX > 50 ? `右移 ${settings.positionX - 50}` : `左移 ${50 - settings.positionX}`} onChange={(value) => updateSetting('positionX', value)} disabled={status === 'segmenting'} />
            <SettingSlider label="主體亮度" value={settings.light} min={-30} max={30} unit={settings.light > 0 ? `+${settings.light}` : settings.light} onChange={(value) => updateSetting('light', value)} disabled={status === 'segmenting'} />
            <SettingSlider label="色溫" value={settings.warmth} min={-30} max={30} unit={settings.warmth > 0 ? `+${settings.warmth}` : settings.warmth} onChange={(value) => updateSetting('warmth', value)} disabled={busy} leftLabel="冷" rightLabel="暖" />
          </section>

          {error && <div className="error-message" role="alert"><X size={18} /><p>{error}</p><button onClick={() => setError('')} aria-label="關閉錯誤訊息"><X size={15} /></button></div>}

          <div className="compose-actions">
            {resultUrl ? (
              <>
                <a className="button-primary download-button" href={resultUrl} download={`旅刻-${destination.city}.jpg`}><Download size={19} />下載旅遊照<span>JPG · 1440 × 1800</span></a>
                <button className="button-secondary" onClick={runSegmentation} disabled={busy}><RotateCcw size={17} />重新去背合成</button>
              </>
            ) : (
              <button className="button-primary compose-button" onClick={runSegmentation} disabled={!sourceFile || busy}>
                {busy ? <LoaderCircle className="spin" size={19} /> : <Aperture size={19} />}
                {busy ? '正在製作旅程…' : '開始自然合成'}<ArrowRight size={19} />
              </button>
            )}
            <p><ShieldCheck size={14} />去背與合成於裝置端完成，照片不作保存</p>
          </div>
        </aside>
      </main>

      {notice && <div className="toast" role="status"><Check size={17} />{notice}</div>}
      <footer className="app-footer"><span>旅刻 ROAMO</span><p>把想念的遠方，變成今天的相片。</p><span>TRAVEL IN A NEW LIGHT</span></footer>
    </div>
  )
}

function SettingSlider({ label, value, min, max, unit, onChange, disabled, leftLabel, rightLabel }: { label: string; value: number; min: number; max: number; unit: string | number; onChange: (value: number) => void; disabled: boolean; leftLabel?: string; rightLabel?: string }) {
  const percentage = ((value - min) / (max - min)) * 100
  return (
    <label className="setting-slider">
      <span><strong>{label}</strong><output>{unit}</output></span>
      <input type="range" min={min} max={max} value={value} disabled={disabled} onChange={(event) => onChange(Number(event.target.value))} style={{ '--range-progress': `${percentage}%` } as React.CSSProperties} />
      {(leftLabel || rightLabel) && <small><i>{leftLabel}</i><i>{rightLabel}</i></small>}
    </label>
  )
}
