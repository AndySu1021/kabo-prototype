import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useChatStore } from '../../core/store/chatStore'
import { useGlobalStore } from '../../core/store/globalStore'
import type { GroupBuyStatus as Status } from '../../core/mock/groupBuys'
import { formatProductPrice, getParticipationPrice } from '../../core/utils/productPrice'
import { BUYER_LIMIT, countsTowardLimit, SELLER_LIMIT } from '../../core/utils/groupBuyRules'
import EmptyState from '../components/EmptyState'
import GroupBuyCard from '../components/GroupBuyCard'
import GroupBuyStatus from '../components/GroupBuyStatus'
import Icon from '../components/Icon'

type Tab = 'selling' | 'buying'
const tabs = [{ id: 'selling', label: '我發起的' }, { id: 'buying', label: '我參與的' }] as const
const statuses: Status[] = ['進行中', '已截止', '已下單', '已完成', '已取消']

export default function MyGroupBuysPage() {
  const currentUser = useGlobalStore((s) => s.currentUser)
  const groupBuys = useGroupBuyStore((s) => s.groupBuys)
  const rooms = useChatStore((s) => s.rooms)
  const [searchParams] = useSearchParams()
  const initialTab: Tab = searchParams.get('tab') === 'buying' ? 'buying' : 'selling'
  const [tab, setTab] = useState<Tab>(initialTab)
  const backTo = searchParams.get('back')

  if (!currentUser.isLoggedIn) {
    return (
      <div className="workspace-page">
        <header className="workspace-heading"><h1 className="page-title">我的拼單</h1></header>
        <EmptyState icon="lock" title="請先登入" description="登入後即可查看和管理你的拼單。">
          <Link className="button" to="/login" state={{ returnTo: '/my-group-buys' }}>前往登入</Link>
        </EmptyState>
      </div>
    )
  }

  const selling = groupBuys.filter((g) => g.sellerId === currentUser.id)
  const buying = groupBuys.filter((g) => g.buyers.some((buyer) => buyer.userId === currentUser.id))
  const list = tab === 'selling' ? selling : buying
  const activeCount = list.filter(countsTowardLimit).length
  const limit = tab === 'selling' ? SELLER_LIMIT : BUYER_LIMIT
  const roleLabel = tab === 'selling' ? '發起' : '參與'

  return (
    <div className="workspace-page my-groups">
      <header className="workspace-heading">
        <h1 className="page-title">我的拼單</h1>
        <Link className="button" to="/create-group-buy"><Icon name="plus" size={18} />建立拼單</Link>
      </header>
      {backTo && (
        <Link
          className="text-button"
          to={backTo}
          style={{ alignSelf: 'flex-start', fontSize: 13, padding: '4px 0' }}
        >
          ← 返回原拼單
        </Link>
      )}
      <div className="segmented" role="group" aria-label="我的拼單類型">
        {tabs.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="workspace-panel participation-limit">
        <span>{roleLabel}名額</span>
        <strong>已使用 {activeCount} / {limit} 筆{activeCount >= limit ? '（已滿）' : ''}</strong>
      </div>
      {list.length ? statuses.map((status) => {
        const groups = list.filter((g) => g.status === status)
        if (!groups.length) return null
        return (
          <section key={status} className="my-groups__section">
            <h2><GroupBuyStatus status={status} /><span>{groups.length} 筆</span></h2>
            <div className="group-grid">{groups.map((group) => {
              const detail = `/group-buy/${group.id}`
              const purchase = group.buyers.find((buyer) => buyer.userId === currentUser.id)
              const room = rooms.find((entry) => entry.groupBuyId === group.id && entry.buyerId === currentUser.id)
              const unread = rooms.filter((entry) => entry.groupBuyId === group.id && entry.sellerId === currentUser.id)
                .reduce((sum, entry) => sum + entry.unreadBySeller, 0)
              const items = purchase?.items.flatMap(({ productId, name, originalPrice, qty }) =>
                originalPrice === undefined ? [] : [{ product: { id: productId ?? name, name, originalPrice }, qty }])
              const estimate = items?.length && items.length === purchase?.items.length
                ? formatProductPrice(getParticipationPrice(items, group).payable)
                : undefined

              return <GroupBuyCard key={group.id} groupBuy={group} compact
                originalTotal={tab === 'buying' ? purchase?.confirmedAmount : undefined} footer={tab === 'selling' ? (
                <div className="group-card__workspace">
                  <span>有效參與 {group.buyers.length} 人</span>
                  {unread > 0 && <span>{unread} 則未讀訊息</span>}
                  <Link className="text-button" to={detail + '?view=management'}>管理拼單</Link>
                </div>
              ) : purchase && (
                <div className="group-card__workspace">
                  <span>已選 {purchase.items.reduce((sum, { qty }) => sum + qty, 0)} 件</span>
                  {estimate && <span>預計商品款 {estimate}</span>}
                  <div className="detail-controls">
                    <Link className="text-button" to={detail + '?view=participation'}>查看參與明細</Link>
                    {room && <Link className="text-button" to={'/chat?' + new URLSearchParams({ room: room.id })}>聯繫發起人</Link>}
                  </div>
                </div>
              )} />
            })}</div>
          </section>
        )
      }) : (
        <EmptyState icon="bag" title={tab === 'selling' ? '還沒有發起拼單' : '還沒有加入拼單'}
          description={tab === 'selling' ? '建立拼單後，即可公開商品與優惠。' : '在探索頁找到想買的商品與可加入的拼單。'}>
          <Link className="button" to={tab === 'selling' ? '/create-group-buy' : '/'}>{tab === 'selling' ? '立即建立拼單' : '前往探索'}</Link>
        </EmptyState>
      )}
    </div>
  )
}
