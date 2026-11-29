import { Fragment, type ReactNode } from 'react'
import Icon from './Icon'
import ProductImage from './ProductImage'

type CatalogImage = { src?: string; demo?: string }

export default function CatalogMedia({ src, demo, preferred, images, compact = false }: {
  src?: string; demo?: string; preferred?: string; images?: CatalogImage[]; compact?: boolean
}) {
  const empty = (
    <span className="catalog-media__empty">
      <Icon name="image" size={compact ? 18 : 28} />
      {!compact && <span>暫無圖片</span>}
    </span>
  )
  const candidates = images ?? [{ src: preferred }, { src, demo }]
  const media = candidates.reduceRight<ReactNode>((fallback, { src, demo }, index) => {
    const url = src || demo
    if (!url) return fallback
    return (
      <Fragment key={`${index}:${url}`}>
        <ProductImage src={url} className="catalog-media__image" fallback={fallback}>
          {!src && <span className="catalog-media__label">{compact ? '示意' : '商品示意'}</span>}
        </ProductImage>
      </Fragment>
    )
  }, empty)

  return (
    <span className="catalog-media" data-compact={compact}>
      {media}
    </span>
  )
}
