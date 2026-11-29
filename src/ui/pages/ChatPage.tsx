import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getReadOnlyReason, useChatStore } from '../../core/store/chatStore'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import type { ChatRoom } from '../../core/mock/chat'
import { demoProductImages } from '../../core/mock/demoProductImages'
import { formatProductPrice } from '../../core/utils/productPrice'
import CatalogMedia from '../components/CatalogMedia'
import GroupBuyStatus from '../components/GroupBuyStatus'
import EmptyState from '../components/EmptyState'
import { LoadingState } from '../components/Feedback'
import Icon from '../components/Icon'

function formatTime(d: Date): string {
  const now = new Date()
  const diffMs = now.getTime() - d.getTime()
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)
  if (diffMins < 1) return '剛剛'
  if (diffMins < 60) return `${diffMins} 分鐘前`
  if (diffHours < 24) return `${diffHours} 小時前`
  if (diffDays < 7) return `${diffDays} 天前`
  return d.toLocaleDateString('zh-TW', { month: 'numeric', day: 'numeric' })
}

const SIDEBAR_PAGE_SIZE = 20

// ── Sidebar ────────────────────────────────────────────────────
function Sidebar({ rooms, currentRoomId, userId, onSelect }: {
  rooms: ChatRoom[]
  currentRoomId: string | null
  userId: string
  onSelect: (roomId: string) => void
}) {
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const loaderRef = useRef<HTMLDivElement>(null)

  // Group rooms by groupBuyId
  const grouped = rooms.reduce<Record<string, ChatRoom[]>>((acc, r) => {
    if (!acc[r.groupBuyId]) acc[r.groupBuyId] = []
    acc[r.groupBuyId].push(r)
    return acc
  }, {})

  const allGroupKeys = Object.keys(grouped)
  const visibleKeys = allGroupKeys.slice(0, page * SIDEBAR_PAGE_SIZE)
  const hasMore = visibleKeys.length < allGroupKeys.length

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
  }, [hasMore, page])

  if (rooms.length === 0) {
    return <EmptyState icon="chat" title="還沒有聊天記錄" description="加入拼單後即可與發起人聯絡。" />
  }

  return (
    <div className="chat-room-list">
      <p className="detail-small">選擇拼單下方的對象，即可切換對話。</p>
      {visibleKeys.map((groupId) => {
        const groupRooms = grouped[groupId]
        const first = groupRooms[0]
        const totalUnread = groupRooms.reduce((sum, room) => sum + unreadCount(room, userId), 0)
        return (
          <section key={groupId} className="chat-room-group">
            <h2 className="chat-group-title">{first.groupBuyTitle}</h2>
            <GroupBuyStatus status={first.groupBuyStatus} />
            {totalUnread > 0 && <span className="count-pill">{totalUnread} 則未讀</span>}
            {groupRooms.map((room) => {
              const unread = unreadCount(room, userId)
              const name = room.sellerId === userId ? room.buyerName : room.sellerName
              const last = room.messages.at(-1)
              return (
                <button className="chat-room-option" key={room.id} type="button"
                  aria-pressed={room.id === currentRoomId} onClick={() => onSelect(room.id)}>
                  <span><strong>{name}</strong>{last && <small>{last.text}</small>}</span>
                  {unread > 0 && <span className="count-pill">{unread} 則未讀</span>}
                </button>
              )
            })}
          </section>
        )
      })}
      <div ref={loaderRef} className="list-note" role="status">
        {loading ? <LoadingState /> : !hasMore ? '已顯示全部' : null}
      </div>
    </div>
  )
}

function unreadCount(room: ChatRoom, userId: string) {
  return room.sellerId === userId ? room.unreadBySeller : room.unreadByBuyer
}

interface Draft {
  text: string
  failed: boolean
}

// ── Chat room ──────────────────────────────────────────────────
function ChatRoom({ room, userId, userName, isSeller, draft, onDraft, onBack }: {
  room: ChatRoom
  userId: string
  userName: string
  isSeller: boolean
  draft: Draft
  onDraft: (draft: Draft) => void
  onBack: () => void
}) {
  const { sendMessage, markRead } = useChatStore()
  const input = draft.text
  const messagesRef = useRef<HTMLDivElement>(null)
  const readOnlyReason = getReadOnlyReason(room)
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => { titleRef.current?.focus() }, [])

  const unread = unreadCount(room, userId)
  useEffect(() => {
    if (!unread) return
    markRead(room.id, isSeller ? 'seller' : 'buyer')
  }, [room.id, isSeller, markRead, unread])

  useEffect(() => {
    const list = messagesRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [room.messages.length])

  function handleSend() {
    const text = input.trim()
    if (!text) return
    const success = sendMessage(room.id, userId, userName, text)
    onDraft(success ? { text: '', failed: false } : { text: input, failed: true })
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      handleSend()
    }
  }

  const otherName = isSeller ? room.buyerName : room.sellerName
  const group = useGroupBuyStore((state) => state.groupBuys.find(({ id }) => id === room.groupBuyId))
  const selection = group?.buyers.find(({ userId }) => userId === room.buyerId) ?? room.endedSelection
  const products = group?.products ?? []
  const productImage = products.find(({ imageUrl }) => imageUrl)?.imageUrl
  const demoImage = products.map(({ id }) => demoProductImages[`${room.groupBuyId}:${id}`]).find(Boolean)

  return (
    <div className="chat-thread">
      {/* Room header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0, background: 'var(--kabo-color-bg-surface)' }}>
        <button onClick={onBack} className="icon-button chat-back" aria-label="返回聊天列表"><Icon name="arrowLeft" /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 ref={titleRef} tabIndex={-1} className="chat-room-title">{otherName}</h2>

        </div>
        <GroupBuyStatus status={room.groupBuyStatus} />
      </div>

      <section aria-label="聊天拼單摘要" className="chat-group-summary">
        <CatalogMedia compact src={productImage} demo={demoImage} preferred={group?.goalImageUrl} />
        <div>
          <Link className="text-button" to={`/group-buy/${encodeURIComponent(room.groupBuyId)}`}>{room.groupBuyTitle}</Link>
          {selection ? <>
            <p className="detail-small">{room.participationEnded ? '原選購' : '對應選購'} · {selection.items.reduce((sum, item) => sum + item.qty, 0)} 件 · 原價小計 {formatProductPrice(selection.confirmedAmount)}</p>
            {selection.items.length > 0 && <details>
              <summary>查看選購品項</summary>
              <ul>{selection.items.map((item) => <li key={item.productId ?? item.name}>{item.name} × {item.qty}</li>)}</ul>
            </details>}
          </> : <p className="detail-small">目前無法查看這筆選購明細。</p>}
        </div>
      </section>

      {/* Messages */}
      <div ref={messagesRef} role="log" aria-label="聊天訊息" style={{ flex: 1, overflowY: 'auto', padding: '12px 16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {readOnlyReason && room.messages.length === 0 && <p className="chat-empty">尚無歷史訊息</p>}
        {room.messages.map((msg) => {
          const isMine = msg.senderId === userId
          return (
            <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: isMine ? 'flex-end' : 'flex-start', gap: 2 }}>
              {!isMine && (
                <span style={{ fontSize: 11, color: 'var(--kabo-color-text-muted)', paddingLeft: 4 }}>{msg.senderName}</span>
              )}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, maxWidth: 'min(82%, 48rem)', flexDirection: isMine ? 'row-reverse' : 'row' }}>
                <div style={{
                  minWidth: 0,
                  whiteSpace: 'pre-wrap',
                  padding: '9px 13px',
                  borderRadius: isMine ? 'var(--kabo-radius-card) var(--kabo-radius-card) 4px var(--kabo-radius-card)' : 'var(--kabo-radius-card) var(--kabo-radius-card) var(--kabo-radius-card) 4px',
                  background: isMine ? 'var(--kabo-color-brand-primary)' : 'var(--kabo-color-brand-subtle)',
                  color: isMine ? 'var(--kabo-color-bg-surface)' : 'var(--kabo-color-text-primary)',
                  fontSize: 14,
                  lineHeight: 1.5,
                  wordBreak: 'break-word',
                }}>
                  {msg.text}
                </div>
                <time dateTime={msg.createdAt.toISOString()} style={{ fontSize: 11, color: 'var(--kabo-color-text-muted)', flexShrink: 0, paddingBottom: 2 }}>{formatTime(msg.createdAt)}</time>
              </div>
            </div>
          )
        })}
      </div>

      {/* Ended banner or input */}
      {readOnlyReason ? (
        <div style={{ padding: '12px 16px', background: 'var(--kabo-color-bg-canvas)', borderTop: '1px solid var(--kabo-color-border-subtle)', textAlign: 'center', flexShrink: 0 }}>
          <p style={{ fontSize: 13, color: 'var(--kabo-color-text-muted)', margin: 0 }}>{readOnlyReason}</p>
        </div>
      ) : (
        <div style={{ padding: '10px 12px', borderTop: '1px solid var(--kabo-color-border-subtle)', background: 'var(--kabo-color-bg-surface)', flexShrink: 0 }}>
          {draft.failed && <div className="chat-send-error">
            <p className="field-error" role="alert">傳送失敗，已保留訊息。</p>
            <button className="button button--secondary" type="button" onClick={handleSend}>重試</button>
          </div>}
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            <textarea
              value={input}
              onChange={(event) => onDraft({ text: event.target.value, failed: false })}
              onKeyDown={handleKey}
              placeholder="輸入訊息…"
              aria-label="輸入訊息"
              className="control chat-composer"
              maxLength={1000}
              rows={1}
              style={{
                flex: 1, borderRadius: 20, border: '1px solid var(--kabo-color-border-subtle)',
                padding: '9px 14px', fontSize: 14, background: 'var(--kabo-color-bg-canvas)',
                outline: 'none', resize: 'none', lineHeight: 1.5,
                maxHeight: 100, overflowY: 'auto',
              }}
            />
            <button
              onClick={handleSend}
              aria-label="傳送訊息"
              disabled={!input.trim()}
              style={{
                width: 44, height: 44, borderRadius: '50%',
                background: input.trim() ? 'var(--kabo-color-brand-primary)' : 'var(--kabo-color-border-subtle)',
                border: 'none', cursor: input.trim() ? 'pointer' : 'default',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0, fontSize: 16,
              }}
            >
              <span className="chat-send-icon"><Icon name="send" /></span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────
export default function ChatPage() {
  const [search, setSearch] = useSearchParams()
  const currentUser = useGlobalStore((state) => state.currentUser)
  const rooms = useChatStore((state) => state.rooms)
  const [drafts, setDrafts] = useState<Record<string, Draft>>({})
  const listHeading = useRef<HTMLHeadingElement>(null)
  const { id: userId, name: userName } = currentUser
  const activeRoomId = search.get('room')
  const myRooms = rooms.filter((room) => room.sellerId === userId || room.buyerId === userId)
  const totalUnread = myRooms.reduce((sum, room) => sum + unreadCount(room, userId), 0)
  const activeRoom = myRooms.find((room) => room.id === activeRoomId)

  if (!currentUser.isLoggedIn) {
    return (
      <div className="workspace-page chat-guest">
        <header className="workspace-heading"><h1 className="page-title">聊天室</h1></header>
        <EmptyState icon="chat" title="請先登入" description="登入後即可查看你的聊天記錄。">
          <Link className="button" to="/login" state={{ returnTo: '/chat' + (activeRoomId ? '?' + new URLSearchParams({ room: activeRoomId }) : '') }}>前往登入</Link>
        </EmptyState>
      </div>
    )
  }

  return (
    <div className="chat-layout" data-room-open={!!activeRoom}>
      <section className="chat-list" aria-labelledby="chat-title">
        <header className="chat-list__heading">
          <h1 className="page-title" id="chat-title" ref={listHeading} tabIndex={-1}>聊天室</h1>
          {totalUnread > 0 && <span className="chat-unread" aria-label={`${totalUnread} 則未讀`}>{totalUnread}</span>}
        </header>
        <Sidebar
          rooms={myRooms}
          currentRoomId={activeRoomId}
          userId={userId}
          onSelect={(room) => setSearch({ room }, { replace: true })}
        />
      </section>
      <section className="chat-conversation" aria-label="拼單對話">
        {activeRoom ? (
          <ChatRoom
            key={userId + activeRoom.id}
            room={activeRoom}
            userId={userId}
            userName={userName}
            isSeller={activeRoom.sellerId === userId}
            draft={drafts[userId + ':' + activeRoom.id] ?? { text: '', failed: false }}
            onDraft={(draft) => setDrafts((previous) => ({ ...previous, [userId + ':' + activeRoom.id]: draft }))}
            onBack={() => {
              setSearch({}, { replace: true })
              requestAnimationFrame(() => listHeading.current?.focus())
            }}
          />
        ) : <EmptyState icon="chat" title="選擇一則對話" description="依拼單查看與對方的訊息。" />}
      </section>
    </div>
  )
}
