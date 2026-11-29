import { Link } from 'react-router-dom'
import { useFavoritesStore } from '../../core/store/favoritesStore'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import EmptyState from '../components/EmptyState'
import GroupBuyCard from '../components/GroupBuyCard'

export default function FavoritesPage() {
  const ids = useFavoritesStore((s) => s.ids)
  const groupBuys = useGroupBuyStore((s) => s.groupBuys)
  const groups = ids.flatMap((id) => groupBuys.find((group) => group.id === id && group.status !== '已取消') ?? [])

  return (
    <div className="collection-page">
      <header className="collection-heading">
        <h1 className="page-title">收藏的拼單</h1>
        <span role="status">{groups.length} 筆拼單</span>
      </header>
      {groups.length ? (
        <div className="group-grid">{groups.map((group) => <GroupBuyCard key={group.id} groupBuy={group} />)}</div>
      ) : (
        <EmptyState icon="bookmark" title="還沒有收藏的拼單" description="收藏感興趣的拼單，方便回來查看。">
          <Link to="/" className="button">探索拼單</Link>
        </EmptyState>
      )}
    </div>
  )
}
