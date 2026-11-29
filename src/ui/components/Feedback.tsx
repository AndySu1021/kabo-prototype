import { useEffect, useState } from 'react'
import { useOnline, useToast } from './useFeedback'
import Icon from './Icon'

export function OfflineBanner() {
  const online = useOnline()
  return <div className="offline-announcement" role="status">
    {!online && <p className="inline-notice"><Icon name="alert" />目前沒有網路連線，僅可查看已載入的內容。</p>}
  </div>
}

export function LoadingState({ message = '載入中…' }: { message?: string }) {
  return <div className="list-loading" role="status">
    <span>{message}</span>
    <span className="list-loading__skeleton" aria-hidden="true" />
  </div>
}

export function Toast() {
  const { message, dismiss } = useToast()
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (!message || paused) return
    const duration = getComputedStyle(document.documentElement).getPropertyValue('--kabo-motion-toast-success')
    const timer = window.setTimeout(dismiss, Number.parseInt(duration, 10))
    return () => window.clearTimeout(timer)
  }, [message, paused, dismiss])

  return (
    <div className={message ? 'toast' : undefined}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false)
      }}>
      <span className="toast-announcement" role="status">{message}</span>
      {message && <button className="icon-button" type="button" aria-label="關閉提示" onClick={() => {
        setPaused(false)
        dismiss()
      }}><Icon name="close" /></button>}
    </div>
  )
}
