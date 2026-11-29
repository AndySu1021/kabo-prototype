import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { GroupBuy } from '../../core/mock/groupBuys'
import { demoProductImages } from '../../core/mock/demoProductImages'
import { getGoalName, getMerchantName, orderedStatusNote } from '../../core/utils/groupBuyPresentation'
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
  footer?: ReactNode
}

export default function GroupBuyCard({ groupBuy: g, organizerLink, footer }: Props) {
  const products = g.products ?? []
  const imageUrl = products.find((product) => product.imageUrl)?.imageUrl
  const demo = products.map((product) => demoProductImages[`${g.id}:${product.id}`]).find(Boolean)
  const deadline = g.status === '進行中' ? relativeDeadline(g.deadline) : undefined
  const status = deadline === '已截止' ? '已截止' : g.status
  const filled = status === '進行中' && g.currentAmount >= g.threshold
  const merchant = getMerchantName(g)
  const goal = getGoalName(g)

  return (
    <article className="group-card">
      <div className="group-card__media">
        <CatalogMedia src={imageUrl} demo={demo} preferred={goal ? g.goalImageUrl : undefined} />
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

        <DiscountBadge discount={g} archived={!g.products?.length} />
        {products.length > 0 && (
          <p className="group-card__products">可選 {products.length} 項 · {products.slice(0, 2).map(({ name }) => name).join('、')}</p>
        )}
        {!!g.gift.trim() && <p className="group-card__gift"><Icon name="gift" size={16} /><span>發起人贈品 · {g.gift}</span></p>}
        <div className="group-card__progress">
          <GroupBuyProgress amount={g.currentAmount} target={g.threshold} labelled={!!goal} />
          <div className="group-card__activity">
            <span><Icon name="users" size={15} />{g.buyerCount} 人參與</span>
            {(status === '進行中' || goal) && (
              <time dateTime={g.deadline.toISOString()}><Icon name="clock" size={15} />{goal ? `截止 ${formatDeadline(g.deadline)}` : deadline}</time>
            )}
          </div>
        </div>
        <OrganizerInfo groupBuy={g} link={organizerLink} />
        {footer}
      </div>
    </article>
  )
}
