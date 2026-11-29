import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useNotificationStore } from '../../core/store/notificationStore'
import { useGlobalStore } from '../../core/store/globalStore'
import type { Notification, NotifType } from '../../core/mock/notifications'
import EmptyState from '../components/EmptyState'
import { LoadingState } from '../components/Feedback'
import Icon, { type IconName } from '../components/Icon'

const PAGE_SIZE = 15

function formatTime(d: Date): string {
  const diff = Date.now() - d.getTime()
  const mins = Math.floor(diff / 60000)
  const hours = Math.floor(diff / 3600000)
  const days = Math.floor(diff / 86400000)
  if (mins < 1) return '剛剛'
  if (mins < 60) return `${mins} 分鐘前`
  if (hours < 24) return `${hours} 小時前`
  if (days < 7) return `${days} 天前`
  return d.toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })
}

const notificationIcons: Record<NotifType, IconName> = {
  buyer_joined: 'users',
  buyer_items_updated: 'edit',
  buyer_left: 'logout',
  buyer_removed: 'close',
  group_reached: 'check',
  group_closed: 'clock',
  group_below_threshold: 'alert',
  group_ordered: 'package',
  chat_message: 'chat',
  group_completed: 'check',
  group_cancelled: 'close',
  group_reopened: 'clock',
  deadline_reminder: 'clock',
}

function NotifRow({ notif, onTap }: { notif: Notification; onTap: () => void }) {
  return (
    <button className="notification-row" type="button" data-type={notif.type} data-unread={!notif.read} onClick={onTap}>
      <span className="notification-row__icon"><Icon name={notificationIcons[notif.type]} size={18} /></span>
      <span className="notification-row__copy">
        <strong>{notif.title}</strong>
        <span>{notif.body}</span>
        <span className="notification-row__meta">
          <time dateTime={notif.createdAt.toISOString()}>{formatTime(notif.createdAt)}</time>
          {!notif.read && <span className="notification-row__unread">未讀</span>}
        </span>
      </span>
    </button>
  )
}

export default function NotificationsPage() {
  const navigate = useNavigate()
  const currentUser = useGlobalStore((s) => s.currentUser)
  const { notifications, markRead, markAllRead } = useNotificationStore()
  const [view, setView] = useState<'all' | 'unread'>('all')
  const filterRef = useRef<HTMLDivElement>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const loaderRef = useRef<HTMLDivElement>(null)

  const myNotifs = notifications
    .filter((n) => n.targetUserId === currentUser.id)
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

  const unread = myNotifs.filter((n) => !n.read)
  const filtered = view === 'unread' ? unread : myNotifs
  const visible = filtered.slice(0, page * PAGE_SIZE)
  const hasMore = visible.length < filtered.length
  const unreadCount = unread.length

  useEffect(() => {
    const el = loaderRef.current
    if (!el || !hasMore) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          observer.disconnect()
          setLoading(true)
          timer = setTimeout(() => { setPage((p) => p + 1); setLoading(false) }, 500)
        }
      },
      { threshold: 0.1 }
    )
    observer.observe(el)
    return () => { observer.disconnect(); clearTimeout(timer) }
  }, [hasMore, page, view])

  function changeView(next: typeof view) {
    if (next === view) return
    setLoading(false)
    setPage(1)
    setView(next)
  }

  return (
    <div className="workspace-page notifications-page">
      <header className="workspace-heading">
        <h1 className="page-title">通知 {unreadCount > 0 && <span className="count-pill">{unreadCount}</span>}</h1>
        {unreadCount > 0 && <button className="text-button" onClick={() => {
          markAllRead(currentUser.id)
          filterRef.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus()
        }}>全部標為已讀</button>}
      </header>
      {currentUser.isLoggedIn && <div className="segmented notification-filters" role="group" aria-label="通知篩選" ref={filterRef}>
        <button type="button" aria-pressed={view === 'all'} onClick={() => changeView('all')}>全部通知</button>
        <button type="button" aria-pressed={view === 'unread'} onClick={() => changeView('unread')}>未讀</button>
      </div>}
      {!currentUser.isLoggedIn ? (
        <EmptyState icon="bell" title="請先登入" description="登入後即可查看你的通知。"><Link className="button" to="/login" state={{ returnTo: '/notifications' }}>前往登入</Link></EmptyState>
      ) : view === 'unread' && unreadCount === 0 ? (
        <EmptyState icon="bell" title="沒有未讀通知" description="全部通知已讀。" />
      ) : myNotifs.length === 0 ? (
        <EmptyState icon="bell" title="目前沒有任何通知" />
      ) : (
        <div className="workspace-panel notification-list">
          {visible.map((notif) => <NotifRow key={notif.id} notif={notif} onTap={() => { markRead(notif.id); navigate(notif.linkTo) }} />)}
          <div ref={loaderRef} className="notification-list__footer" role="status">
            {hasMore && loading ? <LoadingState /> : !hasMore && '已顯示全部'}
          </div>
        </div>
      )}
    </div>
  )
}
