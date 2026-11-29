import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { GroupBuy } from '../../core/mock/groupBuys'
import { demoProductImages } from '../../core/mock/demoProductImages'
import { countsTowardLimit } from '../../core/utils/groupBuyRules'
import { formatProductPrice } from '../../core/utils/productPrice'
import { getGoalName, getGroupBuyCardStatus, getMerchantName, orderedStatusNote } from '../../core/utils/groupBuyPresentation'
import { formatDeadline, relativeDeadline } from '../../core/utils/time'
import CatalogMedia from './CatalogMedia'
import DiscountBadge from './DiscountBadge'
import GroupBuyActions from './GroupBuyActions'
import GroupBuyProgress from './GroupBuyProgress'
import GroupBuyStatus from './GroupBuyStatus'
import Icon from './Icon'
import OrganizerInfo from './OrganizerInfo'

interface Props {
  groupBuy: GroupBuy
  organizerLink?: boolean
  compact?: boolean
  explore?: boolean
  originalTotal?: number
  footer?: ReactNode
}

export default function GroupBuyCard({ groupBuy: g, organizerLink, compact, explore = false, originalTotal = g.currentAmount, footer }: Props) {
  const products = g.products ?? []
  const images = products.map((product) => ({
    src: product.imageUrl,
    demo: demoProductImages[`${g.id}:${product.id}`],
  }))
  const deadline = g.status === '進行中' ? relativeDeadline(g.deadline) : undefined
  const cardStatus = getGroupBuyCardStatus(g)
  const status = cardStatus === '已滿額' ? '進行中' : cardStatus
  const filled = cardStatus === '已滿額'
  const merchant = getMerchantName(g)
  const goal = getGoalName(g)
  const showDeadline = compact || status === '進行中' || !!goal
  const deadlineLabel = explore
    ? relativeDeadline(g.deadline, true)
    : compact || goal ? `截止 ${formatDeadline(g.deadline)}` : deadline

  return (
    <article className={compact ? 'group-card group-card--compact' : 'group-card'} data-explore={explore || undefined}>
      <div className="group-card__media">
        <CatalogMedia images={images} />
        <GroupBuyActions groupBuy={g} />
      </div>
      <div className="group-card__body">
        <div className="group-card__meta">
          <span>{merchant ?? g.category.join('・')}</span>
          {filled ? <span className="group-status" data-status="已滿額">已滿額</span> : <GroupBuyStatus status={status} />}
        </div>
        <h3 className="group-card__title">
          <Link to={`/group-buy/${g.id}`}>{g.title}</Link>
        </h3>
        {status === '已下單' && <p className="group-card__status-note">{orderedStatusNote}</p>}

        {!compact && <DiscountBadge discount={g} archived={!g.products?.length} />}
        {!compact && products.length > 0 && (
          <p className="group-card__products">
            可選 {products.length} 項 · {explore
              ? products.slice(0, 2).map(({ id, name }, index) => (
                <span key={id}>{name}{index === 0 && products.length > 1 ? '、' : ''}</span>
              ))
              : products.slice(0, 2).map(({ name }) => name).join('、')}
          </p>
        )}
        {!compact && !!g.gift.trim() && <p className="group-card__gift"><Icon name="gift" size={16} /><span>發起人贈品 · {g.gift}</span></p>}
        <div className="group-card__progress">
          {compact && !countsTowardLimit(g)
            ? <p className="group-card__cumulative">原價累計 {formatProductPrice(originalTotal)}</p>
            : <GroupBuyProgress amount={g.currentAmount} target={g.threshold} labelled={explore || !!goal} />}
          <div className="group-card__activity">
            <span><Icon name="users" size={15} />{g.buyerCount} 人參與</span>
            {showDeadline && (
              <time dateTime={g.deadline.toISOString()}><Icon name="clock" size={15} />{deadlineLabel}</time>
            )}
          </div>
        </div>
        <OrganizerInfo groupBuy={g} link={organizerLink} />
        {footer}
      </div>
    </article>
  )
}
