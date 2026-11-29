import { Link, useParams } from 'react-router-dom'
import { useGlobalStore } from '../../core/store/globalStore'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import EmptyState from '../components/EmptyState'
import GroupBuyCard from '../components/GroupBuyCard'

export default function OrganizerPublicPage() {
  const { id } = useParams()
  const profile = useGlobalStore((state) => id ? state.publicProfiles[id] : undefined)
  const groupBuys = useGroupBuyStore((state) => state.groupBuys)
  const hosted = groupBuys.filter((group) => group.sellerId === id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
  const publicGroups = hosted.filter(({ status }) => status !== '已取消')
  const organizer = hosted[0]
  const oldestGroup = hosted.at(-1)

  if (!organizer || !oldestGroup) {
    return <div className="workspace-page">
      <EmptyState icon="user" title="找不到這位發起人">
        <Link className="button" to="/">返回探索</Link>
      </EmptyState>
    </div>
  }

  const name = profile?.name || organizer.sellerName
  const joinedYear = profile?.joinedYear ?? oldestGroup.createdAt.getFullYear()
  const completed = hosted.filter(({ status }) => status === '已完成').length
  const active = hosted.filter(({ status }) => status === '進行中').length

  return <div className="workspace-page organizer-page">
    <header className="workspace-panel profile-intro">
      <span className="profile-intro__avatar" aria-hidden="true">
        {profile?.avatar ? <img src={profile.avatar} alt="" /> : name.charAt(0)}
      </span>
      <div className="profile-intro__name">
        <h1 className="page-title">{name}</h1>
        <p className="detail-small">{profile?.phoneVerified === false ? '手機尚未驗證' : '手機已驗證'} · {joinedYear} 年加入 KABO</p>
      </div>
      <dl>
        <div><dt>已完成發起拼單</dt><dd>{completed} 筆</dd></div>
        <div><dt>進行中拼單</dt><dd>{active} 筆</dd></div>
      </dl>
    </header>
    <section className="my-groups__section" aria-labelledby="public-groups-title">
      <h2 id="public-groups-title">公開拼單紀錄</h2>
      {publicGroups.length > 0 ? <div className="group-grid">
        {publicGroups.map((group) => <GroupBuyCard key={group.id} groupBuy={group} organizerLink={false} />)}
      </div> : <EmptyState icon="bag" title="目前沒有公開拼單" />}
    </section>
  </div>
}
