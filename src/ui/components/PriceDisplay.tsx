import type { GroupBuyProduct } from '../../core/mock/groupBuys'
import { formatProductPrice, getProductOffer, type GroupBuyDiscount } from '../../core/utils/productPrice'

export default function PriceDisplay({ product, discount, comparison = false }: {
  product: GroupBuyProduct; discount: GroupBuyDiscount; comparison?: boolean
}) {
  const offer = getProductOffer(product, discount)
  const original = formatProductPrice(product.originalPrice)
  const showStrike = offer.unitPrice < product.originalPrice
  return (
    <span className="price-display" data-comparison={comparison}>
      <span className="price-display__original">
        <small>原價</small>
        {showStrike ? <del>{original}</del> : <span>{original}</span>}
      </span>
      <span className="price-display__offer">
        <small>{offer.label}</small>
        <strong>{offer.value}</strong>
      </span>
    </span>
  )
}
