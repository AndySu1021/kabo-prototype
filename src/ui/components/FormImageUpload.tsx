import { imageFormats } from '../../core/utils/groupBuyRules'
import ProductImage from './ProductImage'

export default function FormImageUpload({ id, label, src, status, onChoose, onRemove }: {
  id: string
  label: string
  src?: string
  status?: string
  onChoose: (file: File) => void
  onRemove: () => void
}) {
  return (
    <div className="form-image">
      <label htmlFor={id}>{src ? '更換' : '上傳'}{label}（選填）</label>
      <input id={id} type="file" accept={imageFormats.join(',')} disabled={status === 'loading'}
        aria-describedby={status && status !== 'loading' ? id + '-error' : undefined}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (file) onChoose(file)
        }} />
      {status === 'loading' && <p className="detail-small" role="status">正在讀取圖片…</p>}
      {status && status !== 'loading' && <p className="field-error" role="alert" id={id + '-error'}>{status}</p>}
      {src && (
        <div className="form-image__preview">
          <ProductImage src={src} fallback={<p className="field-error" role="status">圖片載入失敗，請重新上傳。</p>} />
          <button type="button" className="text-button" disabled={status === 'loading'} onClick={() => { onRemove(); document.getElementById(id)?.focus() }}>移除{label}</button>
        </div>
      )}
    </div>
  )
}
