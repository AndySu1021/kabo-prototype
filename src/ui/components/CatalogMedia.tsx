import Icon from './Icon'
import ProductImage from './ProductImage'

export default function CatalogMedia({ src, demo, preferred, compact = false }: {
  src?: string; demo?: string; preferred?: string; compact?: boolean
}) {
  const empty = (
    <span className="catalog-media__empty">
      <Icon name="image" size={compact ? 18 : 28} />
      {!compact && <span>暫無圖片</span>}
    </span>
  )
  const standard = <>
    <ProductImage src={src || demo} className="catalog-media__image" fallback={empty} />
    {!src && demo && <span className="catalog-media__label">{compact ? '示意' : '商品示意'}</span>}
  </>

  return (
    <span className="catalog-media" data-compact={compact}>
      {preferred ? <ProductImage src={preferred} className="catalog-media__image" fallback={standard} /> : standard}
    </span>
  )
}
