import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import { useChatStore } from '../../core/store/chatStore'
import { formatDeadline, toLocalDateTime } from '../../core/utils/time'
import { getGoalName, getMerchantName, orderedStatusNote } from '../../core/utils/groupBuyPresentation'
import { BUYER_LIMIT, countsTowardLimit, isWebUrl } from '../../core/utils/groupBuyRules'
import { demoProductImages } from '../../core/mock/demoProductImages'
import Dialog from '../components/ConfirmDialog'
import CatalogMedia from '../components/CatalogMedia'
import DiscountBadge from '../components/DiscountBadge'
import EmptyState from '../components/EmptyState'
import { useToast } from '../components/useFeedback'
import GroupBuyActions from '../components/GroupBuyActions'
import GroupBuyProgress from '../components/GroupBuyProgress'
import GroupBuyStatus from '../components/GroupBuyStatus'
import Icon from '../components/Icon'
import OrganizerInfo from '../components/OrganizerInfo'
import PhoneBindingModal from '../components/PhoneBindingModal'
import { ProductList, ProductPicker } from '../components/GroupBuyProducts'
import { formatProductPrice } from '../../core/utils/productPrice'
import type { BuyerEntry, GroupBuy, GroupBuyStatus as Status, ProductSelection } from '../../core/mock/groupBuys'

const statusActions = {
  '已截止': {
    title: '截止拼單？', label: '確定截止',
    message: '截止後將停止加入、修改及自行退出。你可以重新開啟或標記已下單。',
  },
  '已下單': {
    title: '確定標記為已下單？', label: '確定已下單',
    message: '請確認你已向第三方商店下單。標記後無法重新開啟拼單或移除買家。',
  },
  '已完成': {
    title: '標記完成？', label: '確定完成',
    message: '完成後聊天室將轉為唯讀，拼單無法再取消。',
  },
  '已取消': {
    title: '取消拼單？', label: '確定取消',
    message: '取消後將通知買家，聊天室轉為唯讀，拼單無法恢復。第三方訂單須另行處理。',
  },
  '進行中': {
    title: '重新開啟拼單？', label: '確定開啟',
    message: '請設定新的截止時間。拼單未滿額時，符合資格的買家可以加入。',
  },
} satisfies Record<Status, { title: string; label: string; message: string }>

function chatHref(groupId: string, buyerId: string) {
  return `/chat?${new URLSearchParams({ room: `${groupId}__${buyerId}` })}`
}

function SellerActions({ group, onToast }: { group: GroupBuy; onToast: (message: string) => void }) {
  const updateStatus = useGroupBuyStore((state) => state.updateStatus)
  const removeBuyer = useGroupBuyStore((state) => state.removeBuyer)
  const [action, setAction] = useState<Status | null>(null)
  const [removal, setRemoval] = useState<BuyerEntry | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [reopenDeadline, setReopenDeadline] = useState('')
  const [error, setError] = useState('')
  const [minDeadline] = useState(() => toLocalDateTime(new Date()))
  const status = group.status
  const managing = countsTowardLimit(group)
  const dialog = action && statusActions[action]

  function closeDialog() {
    setAction(null)
    setRemoval(null)
    setError('')
  }

  function confirm() {
    if (removal) {
      if (!removeBuyer(group.id, removal.userId)) {
        setError('目前無法移除，請確認連線及拼單狀態。')
        return
      }
      onToast(`已移除 ${removal.name}`)
    } else if (action) {
      const deadline = action === '進行中' ? new Date(reopenDeadline) : undefined
      if (deadline && !(deadline.getTime() > Date.now())) {
        setError('請設定晚於現在的新截止時間。')
        return
      }
      if (!updateStatus(group.id, action, { deadline, cancelReason: cancelReason.trim() || undefined })) {
        setError('目前無法更新，請確認連線及拼單狀態。')
        return
      }
      onToast(action === '進行中' ? '拼單已重新開啟！' : `拼單${action}`)
    }
    closeDialog()
  }

  return (
    <section className="detail-management" aria-label="發起人管理">
      <h2>發起人管理</h2>
      {group.buyers.length > 0 && <ul className="management-buyers">
        {group.buyers.map((buyer) => (
          <li key={buyer.userId}>
            <div>
              <strong>{buyer.name}{buyer.userId === group.sellerId && '（自購）'}</strong>
              <p>{buyer.items.map(({ name, qty }) => `${name} × ${qty}`).join('、')}</p>
              <p>原價小計 {formatProductPrice(buyer.confirmedAmount)}</p>
            </div>
            {buyer.userId !== group.sellerId && <div className="detail-controls">
              <Link className="button button--secondary" to={chatHref(group.id, buyer.userId)}>聊天</Link>
              {managing && <button className="button button--secondary" onClick={() => setRemoval(buyer)} aria-label={`移除 ${buyer.name}`}>移除</button>}
            </div>}
          </li>
        ))}
      </ul>}
      <div className="detail-controls">
        {status === '進行中' && <>
          <Link className="button button--secondary" to={`/edit-group-buy/${group.id}`}>編輯拼單</Link>
          <button className="button button--secondary" onClick={() => setAction('已截止')}>截止拼單</button>
        </>}
        {status === '已截止' && <>
          <button className="button" onClick={() => setAction('已下單')}>標記已下單</button>
          <button className="button button--secondary" onClick={() => { setReopenDeadline(''); setAction('進行中') }}>重新開啟</button>
        </>}
        {status === '已下單' && <button className="button" onClick={() => setAction('已完成')}>標記完成</button>}
        {(managing || status === '已下單') && <button className="button button--secondary" onClick={() => { setCancelReason(''); setAction('已取消') }}>取消拼單</button>}
      </div>
      {dialog && <Dialog title={dialog.title} message={dialog.message} confirmLabel={dialog.label} cancelLabel="返回"
        danger={action === '已取消'} onConfirm={confirm} onCancel={closeDialog}>
        {action === '已下單' && group.currentAmount < group.threshold && <p className="inline-notice">目前尚未達到滿額門檻，請確認仍要標記已下單。</p>}
        {action === '已取消' && <label className="group-form__field">取消原因（選填）
          <textarea className="control" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
        </label>}
        {action === '進行中' && <label className="group-form__field">新截止時間
          <input className="control" type="datetime-local" value={reopenDeadline} min={minDeadline}
            aria-invalid={!!error} aria-describedby={error ? 'status-error' : undefined}
            onChange={(event) => { setReopenDeadline(event.target.value); setError('') }} />
        </label>}
        {error && <p id="status-error" className="field-error" role="alert">{error}</p>}
      </Dialog>}
      {removal && <Dialog title={`移除 ${removal.name}？`}
        message="移除後會扣除買家的原價貢獻，聊天室轉為唯讀，買家無法重新加入。"
        confirmLabel="確定移除" cancelLabel="返回" danger onConfirm={confirm} onCancel={closeDialog}>
        {error && <p className="field-error" role="alert">{error}</p>}
      </Dialog>}
    </section>
  )
}

function BuyerActions({ group, userId, isOpen, joinUnavailable, focusedProductId, onDraft, onToast, onOpenSource }: {
  group: GroupBuy; userId: string; isOpen: boolean; joinUnavailable?: string; focusedProductId?: string
  onDraft: (engaged: boolean) => void
  onToast: (message: string) => void
  onOpenSource: (url: string) => void
}) {
  const { joinGroupBuy, leaveGroupBuy, updateBuyerItems } = useGroupBuyStore()
  const currentUser = useGlobalStore((state) => state.currentUser)
  const hasRoom = useChatStore((state) => state.rooms.some((room) => room.groupBuyId === group.id && room.buyerId === userId))
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const buyer = group.buyers.find((entry) => entry.userId === userId)

  function save(selection: ProductSelection[]) {
    const success = buyer ? updateBuyerItems(group.id, userId, selection) : joinGroupBuy(group.id, userId, currentUser.name, selection)
    if (success) {
      setEditing(false)
      onDraft(false)
      onToast(buyer ? '品項已更新' : '已加入拼單')
    }
    return success
  }

  if (buyer) {
    return (
      <section className="detail-management">
        <h2>我的選購紀錄</h2>
        <ul>{buyer.items.map((item) => <li key={item.productId ?? item.name}>{item.name} × {item.qty}</li>)}</ul>
        <p>商品原價小計 {formatProductPrice(buyer.confirmedAmount)}</p>
        <div className="detail-controls">
          {hasRoom && <Link className="button button--secondary" to={chatHref(group.id, userId)}>開啟聊天室</Link>}
          {isOpen && <>
            {group.products?.length && !editing && <button className="button button--secondary" onClick={() => setEditing(true)}>修改品項</button>}
            <button className="button button--secondary" onClick={() => { setError(''); setConfirmLeave(true) }}>退出拼單</button>
          </>}
        </div>
        {editing && <ProductPicker groupBuy={group} previousContribution={buyer.confirmedAmount} onOpenSource={onOpenSource}
          unavailableReason={!isOpen ? '拼單已停止接受修改，已保留你的選購內容。' : undefined}
          initialSelection={buyer.items.flatMap((item) => item.productId ? [{ productId: item.productId, qty: item.qty }] : [])}
          onCancel={() => setEditing(false)} onSave={save} />}
        {confirmLeave && <Dialog title="確定退出拼單？" confirmLabel="確定退出" cancelLabel="返回" danger
          message="退出後會扣除你的原價貢獻，聊天室轉為唯讀，你將無法重新加入。"
          onCancel={() => setConfirmLeave(false)} onConfirm={() => {
            if (leaveGroupBuy(group.id, userId)) { setConfirmLeave(false); onToast('已退出拼單') }
            else setError('目前無法退出，請確認連線及拼單狀態。')
          }}>
          {error && <p className="field-error" role="alert">{error}</p>}
        </Dialog>}
      </section>
    )
  }

  if (group.exitedUserIds.includes(userId)) return <div className="detail-management">
    <p>你的參與已結束，無法重新加入此拼單。</p>
    {hasRoom && <Link className="button button--secondary" to={chatHref(group.id, userId)}>查看聊天紀錄</Link>}
  </div>
  return <ProductPicker groupBuy={group} focusedProductId={focusedProductId} unavailableReason={joinUnavailable} onOpenSource={onOpenSource} onDraft={() => onDraft(true)}
    initialSelection={focusedProductId ? [{ productId: focusedProductId, qty: 1 }] : []} onSave={save} />
}

export default function GroupBuyDetailPage() {
  const { id } = useParams<{ id: string }>()
  return <GroupBuyDetail key={id} id={id} />
}

function focusProductSelection(section: HTMLElement | null) {
  if (!section?.hasAttribute('tabindex')) return
  const target = section.querySelector<HTMLInputElement>('[data-focused-product] input[type="checkbox"]') ?? section
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'start' })
}

function GroupBuyDetail({ id }: { id?: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const productSection = useRef<HTMLElement>(null)
  const currentUser = useGlobalStore((s) => s.currentUser)
  const [linkWarning, setLinkWarning] = useState<string | null>(null)
  const [showPhoneModal, setShowPhoneModal] = useState(() => searchParams.has('join') && !currentUser.phoneVerified)
  const resumeSelection = useRef(searchParams.has('join'))
  const [draftOwner, setDraftOwner] = useState<string>()
  const showToast = useToast((state) => state.show)
  const [now, setNow] = useState(Date.now)

  const groupBuys = useGroupBuyStore((s) => s.groupBuys)
  const g = groupBuys.find((groupBuy) => groupBuy.id === id)
  const focusedProductId = g?.products?.find((product) => product.id === searchParams.get('product'))?.id
  const deadline = g?.deadline.getTime()
  useEffect(() => {
    if (deadline === undefined || deadline <= now || g?.status !== '進行中') return
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(deadline - Date.now(), 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [deadline, now, g?.status])
  useEffect(() => {
    if (focusedProductId) {
      productSection.current?.querySelector('[data-focused-product]')?.scrollIntoView({ block: 'nearest' })
    }
  }, [id, focusedProductId])
  useEffect(() => {
    if (resumeSelection.current && currentUser.phoneVerified && !showPhoneModal) {
      resumeSelection.current = false
      focusProductSelection(productSection.current)
    }
  }, [currentUser.phoneVerified, showPhoneModal])

  if (!g) {
    return (
      <div className="workspace-page">
        <EmptyState icon="search" title="找不到此拼單" description="此拼單可能已被刪除或連結有誤。">
          <div className="empty-state__actions">
            <button className="button button--secondary" onClick={() => navigate(-1)}>返回上頁</button>
            <button className="button" onClick={() => navigate('/')}>探索拼單</button>
          </div>
        </EmptyState>
      </div>
    )
  }

  const isActive = g.status === '進行中'
  const isOpen = isActive && g.deadline.getTime() > now
  const effectiveIsSeller = currentUser.isLoggedIn && currentUser.id === g.sellerId
  const merchant = getMerchantName(g)
  const goal = getGoalName(g)
  const editPath = `/edit-group-buy/${g.id}`
  const cover = g.products?.find((product) => product.imageUrl)?.imageUrl
  const demoCover = g.products?.map((product) => demoProductImages[`${g.id}:${product.id}`]).find(Boolean)
  const activeBuyerCount = groupBuys.filter((group) =>
    group.id !== g.id && countsTowardLimit(group) &&
    group.buyers.some((buyer) => buyer.userId === currentUser.id)
  ).length
  let joinUnavailable: string | undefined
  if (!isOpen) joinUnavailable = '目前未開放加入拼單。'
  else if (!g.products?.length) joinUnavailable = '此拼單沒有公開商品清單。'
  else if (g.currentAmount >= g.threshold) joinUnavailable = '此拼單已滿額，暫停接受新買家。'
  else if (activeBuyerCount >= BUYER_LIMIT) joinUnavailable = '你的參與名額已用完。請前往我的拼單查看。'
  const hasJoined = g.buyers.some((buyer) => buyer.userId === currentUser.id)
  const hasExited = g.exitedUserIds.includes(currentUser.id)
  const prospectiveBuyer = !hasJoined && !hasExited
  const canStartJoin = prospectiveBuyer && !joinUnavailable
  const keepSelection = draftOwner === currentUser.id
  const chooseProductsInline = currentUser.isLoggedIn && currentUser.phoneVerified && prospectiveBuyer &&
    (canStartJoin || keepSelection)

  function startJoin() {
    if (!currentUser.isLoggedIn) {
      const joinTarget = new URLSearchParams(searchParams)
      joinTarget.set('join', '1')
      navigate('/login', { state: { returnTo: location.pathname + '?' + joinTarget } })
    } else if (!currentUser.phoneVerified) {
      setShowPhoneModal(true)
    } else {
      focusProductSelection(productSection.current)
    }
  }

  function openSource(url: string) {
    if (isWebUrl(url)) setLinkWarning(url)
  }
  const buyerActions = <BuyerActions key={`${g.id}:${currentUser.id}:${focusedProductId ?? ''}`} group={g} userId={currentUser.id}
    isOpen={isOpen} joinUnavailable={joinUnavailable} focusedProductId={focusedProductId}
    onOpenSource={openSource}
    onDraft={(engaged) => setDraftOwner(engaged ? currentUser.id : undefined)}
    onToast={showToast} />

  return (
    <div className="detail-page">
      <button className="text-button back-button" onClick={() => navigate(-1)}><Icon name="arrowLeft" size={17} />返回上一頁</button>

      <header className="detail-heading">
        <div className="detail-eyebrow">
          <span>{merchant ?? g.category.join('・')}</span>
          {isActive && !isOpen ? <GroupBuyStatus status="已截止" /> : isOpen && g.currentAmount >= g.threshold
            ? <span className="group-status" data-status="已滿額">已滿額</span> : <GroupBuyStatus status={g.status} />}
        </div>
        <h1>{g.title}</h1>
      </header>

      <div className="detail-grid">
        <aside className="detail-summary" aria-label="拼單摘要">
          <div className="detail-summary__headline">
            <DiscountBadge discount={g} archived={!g.products?.length} />
            <GroupBuyActions groupBuy={g} />
          </div>
          {goal && <section className="detail-goal" aria-label="活動滿額禮">
            {g.goalImageUrl && <CatalogMedia src={g.goalImageUrl} compact />}
            <div>
              <h2>{goal}</h2>
              <p className="detail-small">活動滿額禮歸發起人</p>
            </div>
          </section>}
          <GroupBuyProgress amount={g.currentAmount} target={g.threshold} labelled />
          <div className="group-card__activity">
            <span><Icon name="users" size={16} />共 {g.buyerCount} 人參與</span>
            <time dateTime={g.deadline.toISOString()}><Icon name="clock" size={16} />截止 {formatDeadline(g.deadline)}</time>
          </div>
          {effectiveIsSeller && isOpen && <div className="detail-controls">
            <Link className="text-button" to={editPath + '?section=gift-image'}>{g.goalImageUrl ? '更換滿額禮圖' : '補上滿額禮圖'}</Link>
            <Link className="text-button" to={editPath + '?section=deadline'}>修改截止時間</Link>
          </div>}
          {canStartJoin && (
            <div className="detail-join">
              <p className="detail-small">挑一件你想買的商品，一起湊到滿額門檻。</p>
              <button type="button" className="button" onClick={startJoin}>加入拼單</button>
              {!currentUser.phoneVerified && <p className="detail-small">加入拼單需登入並完成手機驗證。</p>}
            </div>
          )}
          {prospectiveBuyer && joinUnavailable && !chooseProductsInline && (
            <p className="detail-small">{joinUnavailable}</p>
          )}
          {g.status === '已下單' && <p className="detail-small">{orderedStatusNote}</p>}
        </aside>

        <div className="detail-info">
          {!!g.products?.length && (
            <section ref={productSection} className="detail-catalog" aria-label="可購買商品"
              tabIndex={canStartJoin && chooseProductsInline ? -1 : undefined}>
              {!chooseProductsInline && (cover || demoCover) && <div className="detail-cover"><CatalogMedia src={cover} demo={demoCover} /></div>}
              {chooseProductsInline ? buyerActions : <><h2>可購買商品</h2><ProductList groupBuy={g}
                focusedProductId={focusedProductId} onOpenSource={openSource} /></>}
            </section>
          )}
          {g.gift && <section className="detail-gift">
            <h2><Icon name="gift" size={19} />發起人提供的贈品說明</h2>
            <p>{g.gift}</p>
          </section>}
          {g.description && <section><h2>拼單說明</h2><p>{g.description}</p></section>}
          {g.cancelReason && <section><h2>取消原因</h2><p>{g.cancelReason}</p></section>}
          {g.note && <section><h2>備註</h2><p>{g.note}</p></section>}
          {g.link && isWebUrl(g.link) && (
            <section>
              <h2>活動連結</h2>
              <button className="text-button detail-url" onClick={() => setLinkWarning(g.link!)}>{g.link} ↗</button>
            </section>
          )}
          <section className="detail-seller">
            <h2>發起人</h2>
            <OrganizerInfo groupBuy={g} detailed />
          </section>
        </div>
      </div>

      {currentUser.isLoggedIn && (effectiveIsSeller || hasJoined || hasExited) && (
        <div className="detail-actions">
          {effectiveIsSeller && <SellerActions key={g.id} group={g} onToast={showToast} />}
          {(hasJoined || hasExited) && buyerActions}
        </div>
      )}
      <p className="detail-small">KABO 提供拼單撮合，付款及交貨由雙方自行協商。</p>

      {linkWarning && (
        <Dialog
          title="即將前往外部網站"
          message="KABO 不對外部網站的內容負責，請自行判斷安全性。確定要繼續嗎？"
          confirmLabel="繼續前往"
          cancelLabel="取消"
          onCancel={() => setLinkWarning(null)}
          onConfirm={() => { window.open(linkWarning, '_blank', 'noopener,noreferrer'); setLinkWarning(null) }}
        >
          <p className="modal-url">{linkWarning}</p>
        </Dialog>
      )}

      {showPhoneModal && currentUser.isLoggedIn && !currentUser.phoneVerified && canStartJoin && (
        <PhoneBindingModal onClose={() => setShowPhoneModal(false)} onSuccess={() => { resumeSelection.current = true }} />
      )}

    </div>
  )
}

