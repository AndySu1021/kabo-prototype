import { Link } from 'react-router-dom'
import type { GroupBuy } from '../../core/mock/groupBuys'
import { useGlobalStore } from '../../core/store/globalStore'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'

export default function OrganizerInfo({ groupBuy, detailed = false, link = true }: { groupBuy: GroupBuy; detailed?: boolean; link?: boolean }) {
  const profile = useGlobalStore((state) => state.publicProfiles[groupBuy.sellerId])
  const completed = useGroupBuyStore((state) => state.groupBuys.filter(
    ({ sellerId, status }) => sellerId === groupBuy.sellerId && status === '已完成',
  ).length)
  const name = profile?.name || groupBuy.sellerName

  return (
    <div className="organizer" data-detailed={detailed}>
      <span className="organizer__avatar" aria-hidden="true">
        {profile?.avatar ? <img src={profile.avatar} alt="" /> : name.charAt(0)}
      </span>
      <span className="organizer__text">
        {link ? <Link className="organizer__link" to={`/organizer/${encodeURIComponent(groupBuy.sellerId)}`} aria-label={`查看 ${name} 的公開個人頁面`}>{name}</Link> : <strong>{name}</strong>}
        <span>已完成 {completed} 筆發起拼單</span>
      </span>
    </div>
  )
}
