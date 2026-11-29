import { formatProductPrice, type GroupBuyDiscount } from '../../core/utils/productPrice'
import Icon from './Icon'

export default function DiscountBadge({ discount, archived = false }: { discount: GroupBuyDiscount; archived?: boolean }) {
  const fixed = discount.discountType === 'amount'
  const amount = fixed
    ? `${archived ? '整團折抵' : '每件折'} ${formatProductPrice(discount.discountValue)}`
    : `${archived ? '' : '每件 '}${discount.discountValue} 折`
  return (
    <span className="discount-badge">
      <Icon name="tag" size={17} />
      <strong>{amount}</strong>
    </span>
  )
}
