import { useState } from 'react'
import { ArrowUpFromLine, ChevronLeft, ChevronRight, Image as ImageIcon, LoaderCircle, Sparkles, Upload } from 'lucide-react'
import type { Destination } from '@contracts/destinations'

export type ProcessStatus = 'idle' | 'segmenting' | 'composing' | 'done' | 'error'
type ViewMode = 'result' | 'original' | 'cutout'

type PreviewProps = {
  destination: Destination
  originalUrl: string | null
  foregroundUrl: string | null
  resultUrl: string | null
  status: ProcessStatus
  progress: number
  statusText: string
  onUpload: () => void
  onSample: () => void
  onDrop: (file: File) => void
}

export function Preview({ destination, originalUrl, foregroundUrl, resultUrl, status, progress, statusText, onUpload, onSample, onDrop }: PreviewProps) {
  const [mode, setMode] = useState<ViewMode>('result')
  const [compare, setCompare] = useState(50)
  const [dragging, setDragging] = useState(false)
  const busy = status === 'segmenting' || status === 'composing'
  const hasResult = Boolean(resultUrl)
  const activeMode = mode === 'result' && !hasResult ? 'original' : mode
  return (
    <section className={`preview-shell ${dragging ? 'is-dragging' : ''}`} aria-label="照片預覽"
      onDragOver={(event) => { event.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDragging(false)
        const file = event.dataTransfer.files[0]
        if (file) onDrop(file)
      }}>
      <div className="preview-topbar">
        <div className="view-tabs" aria-label="預覽模式">
          <button className={activeMode === 'result' ? 'active' : ''} onClick={() => setMode('result')} disabled={!hasResult}>合成效果</button>
          <button className={activeMode === 'original' ? 'active' : ''} onClick={() => setMode('original')} disabled={!originalUrl}>原圖</button>
          <button className={activeMode === 'cutout' ? 'active' : ''} onClick={() => setMode('cutout')} disabled={!foregroundUrl}>去背主體</button>
        </div>
        <span className="preview-format">4 : 5&nbsp;&nbsp;·&nbsp;&nbsp;HD</span>
      </div>
      <div className={`preview-stage ${activeMode === 'cutout' ? 'checkerboard' : ''}`}>
        {!originalUrl && <>
          <img className="empty-destination" src={destination.image} alt={`${destination.city}${destination.name}`} />
          <div className="empty-shade" />
          <div className="empty-location">
            <span>{destination.country} · {destination.region}</span>
            <h2>{destination.city}</h2>
            <p>{destination.description}</p>
          </div>
          <div className="empty-upload">
            <span className="upload-orbit"><ArrowUpFromLine size={22} strokeWidth={1.6} /></span>
            <h3>你的旅程，從一張照片開始</h3>
            <p>拖放照片到這裡，或從裝置選擇</p>
            <div className="empty-actions">
              <button className="button-primary" onClick={onUpload}><Upload size={18} />上傳照片</button>
              <button className="button-text" onClick={onSample}>先用範例體驗<ChevronRight size={17} /></button>
            </div>
            <small>JPG、PNG、WebP · 最大 12 MB</small>
          </div>
        </>}
        {originalUrl && activeMode === 'original' && <img className="photo-contain" src={originalUrl} alt="上傳的原始照片" />}
        {foregroundUrl && activeMode === 'cutout' && <img className="photo-contain cutout-photo" src={foregroundUrl} alt="去背後的主體" />}
        {resultUrl && activeMode === 'result' && <>
          <img className="photo-contain result-base" src={resultUrl} alt={`在${destination.city}的合成旅遊照`} />
          <div className="compare-original" style={{ clipPath: `inset(0 ${100 - compare}% 0 0)` }}>
            <img className="photo-contain" src={originalUrl!} alt="合成前原圖" />
          </div>
          <div className="compare-line" style={{ left: `${compare}%` }} aria-hidden="true">
            <span><ChevronLeft size={15} /><ChevronRight size={15} /></span>
          </div>
          <span className="compare-label before">BEFORE</span>
          <span className="compare-label after">AFTER</span>
          <input className="compare-range" type="range" min="0" max="100" value={compare}
            onChange={(event) => setCompare(Number(event.target.value))} aria-label="拖曳比較原圖與合成效果" />
        </>}
        {busy && <div className="processing-overlay" role="status" aria-live="polite">
          <div className="processing-mark"><LoaderCircle size={28} className="spin" /></div>
          <span className="processing-kicker">ROAMO IMAGE ENGINE</span>
          <h3>{status === 'segmenting' ? '正在分離主體' : '正在融入現場光線'}</h3>
          <p>{statusText}</p>
          <div className={`processing-track ${status === 'composing' ? 'indeterminate' : ''}`}>
            <span style={{ width: `${Math.max(4, progress)}%` }} />
          </div>
          {status === 'segmenting' && progress > 0 && <strong>{Math.round(progress)}%</strong>}
        </div>}
        {dragging && <div className="drop-message"><ImageIcon size={28} />放開以上傳照片</div>}
      </div>
      <div className="preview-footer">
        <div><span className="live-dot" /><span>{hasResult ? '合成完成' : originalUrl ? '準備合成' : '等待照片'}</span></div>
        <p>{destination.coordinates}</p>
        {hasResult && <span className="ai-note"><Sparkles size={13} />光色已匹配</span>}
      </div>
    </section>
  )
}
