import type { GroupBuy } from '../../core/mock/groupBuys'

export default function OrganizerInfo({ groupBuy, detailed = false }: { groupBuy: GroupBuy; detailed?: boolean }) {
  return (
    <div className="organizer" data-detailed={detailed}>
      <span className="organizer__avatar" aria-hidden="true">{groupBuy.sellerName.charAt(0)}</span>
      <span className="organizer__text">
        <strong>{groupBuy.sellerName}</strong>
        <span>已完成 {groupBuy.sellerCompletedCount} 筆拼單</span>
      </span>
    </div>
  )
}
