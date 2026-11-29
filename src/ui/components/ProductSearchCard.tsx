import { Link } from 'react-router-dom'
import { demoProductImages } from '../../core/mock/demoProductImages'
import type { ProductSearchResult } from '../../core/utils/productSearch'
import CatalogMedia from './CatalogMedia'
import Icon from './Icon'
import PriceDisplay from './PriceDisplay'

export default function ProductSearchCard({ result }: { result: ProductSearchResult }) {
  const { product, groupBuy, availability, canJoin } = result
  const demoImage = demoProductImages[`${groupBuy.id}:${product.id}`]
  const details = `/group-buy/${groupBuy.id}?${new URLSearchParams({ product: product.id })}`

  return (
    <li className="product-search-card">
      <Link className="product-search-card__link" to={details}>
        <div className="product-search-card__media">
          <CatalogMedia src={product.imageUrl} demo={demoImage} />
        </div>
        <div className="product-search-card__body">
          <h2>{product.name}</h2>
          <p className="product-search-card__group">拼單 · {groupBuy.title}</p>
          <PriceDisplay product={product} discount={groupBuy} comparison />
          <div className="product-search-card__footer">
            <span className="group-status" data-status={canJoin ? '進行中' : availability}>{availability}</span>
            <Icon name="arrowRight" size={17} />
          </div>
        </div>
      </Link>
    </li>
  )
}
