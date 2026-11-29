import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import type { GroupBuyStatus as Status } from '../../core/mock/groupBuys'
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
  const [tab, setTab] = useState<Tab>('selling')

  if (!currentUser.isLoggedIn) {
    return (
      <div className="workspace-page">
        <header className="workspace-heading"><h1 className="page-title">我的拼單</h1></header>
        <EmptyState icon="lock" title="請先登入" description="登入後即可查看和管理你的拼單。">
          <Link className="button" to="/login">前往登入</Link>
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
      <div className="segmented" role="group" aria-label="我的拼單類型">
        {tabs.map(({ id, label }) => (
          <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="workspace-panel participation-limit">
        <div><span>已使用的{roleLabel}名額</span><strong>{activeCount} / {limit}{activeCount >= limit && '（已滿）'}</strong></div>
        <progress aria-label={roleLabel + '拼單名額'} value={Math.min(activeCount, limit)} max={limit} />
        {activeCount >= limit && <p>名額已滿。進行中和已截止的拼單會占用名額。</p>}
      </div>
      {list.length ? statuses.map((status) => {
        const groups = list.filter((g) => g.status === status)
        if (!groups.length) return null
        return (
          <section key={status} className="my-groups__section">
            <h2><GroupBuyStatus status={status} /><span>{groups.length} 筆</span></h2>
            <div className="group-grid">{groups.map((group) => <GroupBuyCard key={group.id} groupBuy={group} />)}</div>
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
