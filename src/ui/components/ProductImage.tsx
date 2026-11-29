import { useState, type ReactNode } from 'react'

export default function ProductImage({ src, className = 'product-image', fallback = null }: {
  src?: string; className?: string; fallback?: ReactNode
}) {
  const [failedUrl, setFailedUrl] = useState<string>()
  if (!src || src === failedUrl) return fallback

  return <img className={className} src={src} alt="" width="508" height="508" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(src)} />
}
