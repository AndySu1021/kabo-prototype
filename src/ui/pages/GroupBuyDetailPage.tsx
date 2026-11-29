import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useGlobalStore } from '../../core/store/globalStore'
import { useChatStore } from '../../core/store/chatStore'
import { formatDeadline, toLocalDateTime } from '../../core/utils/time'
import { getGoalName, getMerchantName, orderedStatusNote } from '../../core/utils/groupBuyPresentation'
import { BUYER_LIMIT, countsTowardLimit, isWebUrl, validateReopenDeadline } from '../../core/utils/groupBuyRules'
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
import Modal from '../components/Modal'
import JoinSuccessDialog from '../components/JoinSuccessDialog'
import ProductOrderSummary from '../components/ProductOrderSummary'
import PhoneBindingModal from '../components/PhoneBindingModal'
import { ProductList, ProductPicker } from '../components/GroupBuyProducts'
import { formatProductPrice, getParticipationPrice } from '../../core/utils/productPrice'
import type { BuyerEntry, GroupBuy, GroupBuyStatus as Status, ProductSelection } from '../../core/mock/groupBuys'

const settlementReminder = '請先與對方確認付款、退款及交貨安排。'

const statusActions = {
  '已截止': {
    title: '截止拼單？', label: '確定截止',
    message: '截止後將停止加入、修改及自行退出。你可以標記已下單。',
  },
  '已下單': {
    title: '確定標記為已下單？', label: '確定已下單',
    message: '請確認你已向第三方商店下單。標記後無法移除買家。',
  },
  '已完成': {
    title: '標記完成？', label: '確定完成',
    message: '完成後拼單無法再取消。',
  },
  '已取消': {
    title: '取消拼單？', label: '確定取消',
    message: '取消後將通知買家，拼單無法恢復。',
  },
} satisfies Record<Exclude<Status, '進行中'>, { title: string; label: string; message: string }>

function chatHref(groupId: string, buyerId: string) {
  return `/chat?${new URLSearchParams({ room: `${groupId}__${buyerId}` })}`
}

function defaultReopenDeadline(group: GroupBuy) {
  const now = Date.now()
  const original = group.deadline.getTime()
  if (original > now) return group.deadline
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  tomorrow.setHours(group.deadline.getHours(), group.deadline.getMinutes(), group.deadline.getSeconds(), 0)
  return tomorrow
}

function SellerActions({ group, onToast }: { group: GroupBuy; onToast: (message: string) => void }) {
  const updateStatus = useGroupBuyStore((state) => state.updateStatus)
  const reopenGroupBuy = useGroupBuyStore((state) => state.reopenGroupBuy)
  const removeBuyer = useGroupBuyStore((state) => state.removeBuyer)
  const [action, setAction] = useState<keyof typeof statusActions | null>(null)
  const [view, setView] = useState<'buyers' | 'products'>('buyers')
  const [cancelled, setCancelled] = useState(false)
  const copyPath = '/create-group-buy?' + new URLSearchParams({ copy: group.id })
  const [removal, setRemoval] = useState<BuyerEntry | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [error, setError] = useState('')
  const [reopening, setReopening] = useState(false)
  const [defaultDeadline, setDefaultDeadline] = useState(() => defaultReopenDeadline(group))
  const [reopenDeadline, setReopenDeadline] = useState(() => toLocalDateTime(defaultDeadline))
  const [reopenError, setReopenError] = useState('')
  const unread = useChatStore((state) => state.rooms
    .filter((room) => room.groupBuyId === group.id && room.sellerId === group.sellerId)
    .reduce((sum, room) => sum + room.unreadBySeller, 0))
  const quantity = group.buyers.reduce((sum, buyer) => sum + buyer.items.reduce((units, item) => units + item.qty, 0), 0)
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
      if (!updateStatus(group.id, action, { cancelReason: cancelReason.trim() || undefined })) {
        setError('目前無法更新，請確認連線及拼單狀態。')
        return
      }
      if (action === '已取消') setCancelled(true)
      else onToast(`拼單${action}`)
    }
    closeDialog()
  }

  function confirmReopen() {
    const newDeadline = reopenDeadline === toLocalDateTime(defaultDeadline) ? defaultDeadline : new Date(reopenDeadline)
    const err = validateReopenDeadline(group, newDeadline, Date.now())
    if (err) { setReopenError(err); return }
    if (!reopenGroupBuy(group.id, newDeadline)) { setReopenError('目前無法重新開啟，請確認連線及拼單狀態。'); return }
    setReopening(false)
    onToast('拼單已重新開啟')
  }

  return (
    <section className="detail-management" aria-label="發起人管理">
      <h2 id="management" tabIndex={-1}>發起人管理</h2>
      {managing && <p className="inline-notice">拼單發布後，商品、優惠及截止時間等公開條件已鎖定，無法修改。如需調整，請取消後重新發起。</p>}
      <p className="detail-small">共 {group.buyers.length} 筆有效選購 · {quantity} 件商品{unread > 0 && ` · ${unread} 則未讀訊息`}</p>
      <GroupBuyProgress amount={group.currentAmount} target={group.threshold} labelled />
      <div className="detail-controls">
        <Link className="button button--secondary" to={copyPath}>複製拼單</Link>
      </div>
      <div role="group" aria-label="選購檢視方式" className="segmented">
        <button type="button" aria-pressed={view === 'buyers'} onClick={() => setView('buyers')}>依買家查看</button>
        <button type="button" aria-pressed={view === 'products'} onClick={() => setView('products')}>依商品查看</button>
      </div>
      {view === 'products' && <ProductOrderSummary buyers={group.buyers} />}
      {view === 'buyers' && !group.buyers.length && <p className="detail-small">目前沒有有效選購。</p>}
      {view === 'buyers' && group.buyers.length > 0 && <ul className="management-buyers">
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
        {status === '進行中' && <button className="button button--secondary" onClick={() => setAction('已截止')}>截止拼單</button>}
        {status === '已截止' && <>
          <button className="button button--secondary" onClick={() => {
            const deadline = defaultReopenDeadline(group)
            setDefaultDeadline(deadline)
            setReopenDeadline(toLocalDateTime(deadline))
            setReopenError('')
            setReopening(true)
          }}>重新開啟</button>
          <button className="button" onClick={() => setAction('已下單')}>標記已下單</button>
        </>}
        {status === '已下單' && <button className="button" onClick={() => setAction('已完成')}>標記完成</button>}
      </div>
      {(managing || status === '已下單') && <div className="detail-controls management-danger">
        <button className="button button--secondary" onClick={() => { setCancelReason(''); setAction('已取消') }}>取消拼單</button>
      </div>}
      {cancelled && <Modal title="拼單已取消" onCancel={() => setCancelled(false)}>
        <p className="modal-description">你可以複製公開資料，重新確認條件後再發起拼單。</p>
        <div className="modal-actions">
          <button type="button" className="button button--secondary" onClick={() => setCancelled(false)} autoFocus>返回拼單詳情</button>
          <Link className="button" to={copyPath}>複製並重新發起</Link>
        </div>
      </Modal>}
      {reopening && <Modal title="重新開啟拼單" onCancel={() => setReopening(false)}>
        <div className="modal-description">
          <p>原截止時間：{formatDeadline(group.deadline)}</p>
          <label className="group-form__field">新截止時間
            <input type="datetime-local" className="control" value={reopenDeadline} aria-invalid={!!reopenError}
              aria-describedby={reopenError ? 'reopen-deadline-error' : undefined}
              onChange={(e) => { setReopenDeadline(e.target.value); setReopenError('') }} />
          </label>
          {reopenError && <p id="reopen-deadline-error" className="field-error" role="alert">{reopenError}</p>}
        </div>
        <div className="modal-actions">
          <button type="button" className="button button--secondary" onClick={() => setReopening(false)} autoFocus>返回</button>
          <button type="button" className="button" onClick={confirmReopen}>確認重新開啟</button>
        </div>
      </Modal>}
      {dialog && <Dialog title={dialog.title} message={dialog.message} confirmLabel={dialog.label} cancelLabel="返回"
        danger={action === '已取消'} onConfirm={confirm} onCancel={closeDialog}>
        {(action === '已完成' || action === '已取消') && <p className="inline-notice">{settlementReminder}</p>}
        {action === '已取消' && status === '已下單' && <p className="inline-notice">請另外到第三方商店取消訂單，站內取消只更新 KABO 的拼單狀態。</p>}
        {action === '已下單' && group.currentAmount < group.threshold && <p className="inline-notice">目前尚未達到滿額門檻，請確認仍要標記已下單。</p>}
        {action === '已取消' && <label className="group-form__field">取消原因（選填）
          <textarea className="control" value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} />
        </label>}
        {error && <p id="status-error" className="field-error" role="alert">{error}</p>}
      </Dialog>}
      {removal && <Dialog title={`移除 ${removal.name}？`}
        message={`移除後會扣除買家的原價貢獻，買家無法重新加入。${settlementReminder}`}
        confirmLabel="確定移除" cancelLabel="返回" danger onConfirm={confirm} onCancel={closeDialog}>
        {error && <p className="field-error" role="alert">{error}</p>}
      </Dialog>}
    </section>
  )
}

function buyerStatusDesc(group: GroupBuy, isOpen: boolean): string {
  if (isOpen && group.currentAmount >= group.threshold)
    return '暫停接受新買家。已加入的買家仍可在截止前修改或退出。'
  if (isOpen)
    return '截止前可修改選購或退出。'
  if (group.status === '進行中' || group.status === '已截止')
    return '已停止接受加入，無法自行修改或退出。如需調整，請聯繫發起人。'
  if (group.status === '已下單')
    return '發起人已向商店下單，可在聊天室確認交貨安排。'
  if (group.status === '已完成')
    return '發起人已將拼單標記為完成，仍可查看選購紀錄或開啟聊天室。'
  if (group.status === '已取消')
    return '拼單已取消，仍可聯繫發起人處理後續事項。'
  return ''
}

function BuyerActions({ group, userId, isOpen, onToast, onOpenSource }: {
  group: GroupBuy; userId: string; isOpen: boolean
  onToast: (message: string) => void
  onOpenSource: (url: string) => void
}) {
  const { leaveGroupBuy, updateBuyerItems } = useGroupBuyStore()
  const hasRoom = useChatStore((state) => state.rooms.some((room) => room.groupBuyId === group.id && room.buyerId === userId))
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const buyer = group.buyers.find((entry) => entry.userId === userId)

  function save(selection: ProductSelection[]) {
    const success = updateBuyerItems(group.id, userId, selection)
    if (success) {
      setEditing(false)
      onToast('品項已更新')
    }
    return success
  }

  if (buyer) {
    return (
      <section className="detail-management">
        <h2 id="participation" tabIndex={-1}>我的選購紀錄</h2>
        <ul>{buyer.items.map((item) => <li key={item.productId ?? item.name}>{item.name} × {item.qty}</li>)}</ul>
        <p>商品原價小計 {formatProductPrice(buyer.confirmedAmount)}</p>
        <p className="detail-small">{buyerStatusDesc(group, isOpen)}</p>
        <div className="detail-controls">
          {isOpen && <>
            {group.products?.length && !editing && <button className="button button--secondary" onClick={() => setEditing(true)}>修改品項</button>}
            <button className="button button--secondary" onClick={() => { setError(''); setConfirmLeave(true) }}>退出拼單</button>
          </>}
          {hasRoom && <Link className="button button--secondary" to={chatHref(group.id, userId)}>開啟聊天室</Link>}
        </div>
        {editing && <ProductPicker groupBuy={group} previousContribution={buyer.confirmedAmount} onOpenSource={onOpenSource}
          unavailableReason={!isOpen ? '拼單已停止接受修改，已保留你的選購內容。' : undefined}
          initialSelection={buyer.items.flatMap((item) => item.productId ? [{ productId: item.productId, qty: item.qty }] : [])}
          onCancel={() => setEditing(false)} onSave={save} />}
        {confirmLeave && <Dialog title="確定退出拼單？" confirmLabel="確定退出" cancelLabel="返回" danger
          message={`退出後會扣除你的原價貢獻，你將無法重新加入。${settlementReminder}`}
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
    {hasRoom && <Link className="button button--secondary" to={chatHref(group.id, userId)}>開啟聊天室</Link>}
  </div>
  return null
}

export default function GroupBuyDetailPage() {
  const { id } = useParams<{ id: string }>()
  return <GroupBuyDetail key={id} id={id} />
}

function readJoinDraft(id?: string): ProductSelection[] | undefined {
  try {
    const draft: unknown = JSON.parse(sessionStorage.getItem(`kabo:join:${id}`) ?? 'null')
    if (Array.isArray(draft)) {
      return draft.filter((entry): entry is ProductSelection => !!entry && typeof entry.productId === 'string' &&
        Number.isSafeInteger(entry.qty) && entry.qty > 0)
    }
  } catch {
    // A blocked or invalid storage entry can be discarded.
  }
}

function GroupBuyDetail({ id }: { id?: string }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const productSection = useRef<HTMLElement>(null)
  const currentUser = useGlobalStore((s) => s.currentUser)
  const [linkWarning, setLinkWarning] = useState<string | null>(null)
  const showToast = useToast((state) => state.show)
  const [now, setNow] = useState(Date.now)
  const groupBuys = useGroupBuyStore((s) => s.groupBuys)
  const g = groupBuys.find((groupBuy) => groupBuy.id === id)
  const focusedProductId = g?.products?.find((product) => product.id === searchParams.get('product'))?.id
  const isActive = g?.status === '進行中'
  const isOpen = isActive && g.deadline.getTime() > now
  const hasJoined = g?.buyers.some((buyer) => buyer.userId === currentUser.id)
  const hasExited = g?.exitedUserIds.includes(currentUser.id)
  const prospectiveBuyer = !hasJoined && !hasExited
  const activeBuyerCount = groupBuys.filter((group) =>
    group.id !== g?.id && countsTowardLimit(group) &&
    group.buyers.some((buyer) => buyer.userId === currentUser.id)
  ).length
  const requestedResume = searchParams.has('join') && currentUser.isLoggedIn
  const [hasRequestedJoin, setHasRequestedJoin] = useState(requestedResume)
  const quotaFull = activeBuyerCount >= BUYER_LIMIT
  let joinUnavailable: string | undefined
  if (!isOpen) joinUnavailable = '目前未開放加入拼單。'
  else if (!g?.products?.length) joinUnavailable = '此拼單沒有公開商品清單。'
  else if (g.currentAmount >= g.threshold) joinUnavailable = '此拼單已滿額，暫停接受新買家。'
  else if (hasRequestedJoin && quotaFull) joinUnavailable = '你的參與名額已用完。'

  const [draft] = useState(() => readJoinDraft(id))
  const canResume = requestedResume && prospectiveBuyer && !joinUnavailable && !!draft?.length
  const [showPhoneModal, setShowPhoneModal] = useState(canResume && !currentUser.phoneVerified)
  const [reviewing, setReviewing] = useState(canResume && currentUser.phoneVerified)
  const [keepPicker, setKeepPicker] = useState(!!draft?.length)
  const [success, setSuccess] = useState<{ quantity: number; payable: number }>()
  const [draftError, setDraftError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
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
    if (!requestedResume) return
    const next = new URLSearchParams(searchParams)
    next.delete('join')
    const search = next.toString()
    navigate(location.pathname + (search ? '?' + search : ''), { replace: true })
  }, [requestedResume, searchParams, location.pathname, navigate])

  const detailView = searchParams.get('view')
  const canViewDetail = (detailView === 'management' && currentUser.isLoggedIn && currentUser.id === g?.sellerId) ||
    (detailView === 'participation' && currentUser.isLoggedIn && hasJoined)
  useEffect(() => {
    if (!detailView || !canViewDetail) return
    const frame = requestAnimationFrame(() => {
      const heading = document.getElementById(detailView)
      heading?.focus({ preventScroll: true })
      heading?.scrollIntoView({ block: 'start' })
    })
    return () => cancelAnimationFrame(frame)
  }, [detailView, canViewDetail])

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

  const effectiveIsSeller = currentUser.isLoggedIn && currentUser.id === g.sellerId
  const merchant = getMerchantName(g)
  const goal = getGoalName(g)
  const cover = g.products?.find((product) => product.imageUrl)?.imageUrl
  const demoCover = g.products?.map((product) => demoProductImages[`${g.id}:${product.id}`]).find(Boolean)
  const chooseProductsInline = prospectiveBuyer && !!g.products?.length &&
    ((isOpen && g.currentAmount < g.threshold) || keepPicker)

  function requestJoin(selection: ProductSelection[]) {
    setDraftError('')
    setHasRequestedJoin(true)
    if (quotaFull) {
      try {
        sessionStorage.setItem(`kabo:join:${id}`, JSON.stringify(selection))
      } catch {
        // Storage unavailable; selection will not persist across navigation.
      }
      return
    }
    if (!currentUser.isLoggedIn) {
      try {
        sessionStorage.setItem(`kabo:join:${id}`, JSON.stringify(selection))
      } catch {
        setDraftError('無法暫存選購內容。請確認瀏覽器允許頁面使用工作階段儲存空間。')
        return
      }
      const joinTarget = new URLSearchParams(searchParams)
      joinTarget.set('join', '1')
      navigate('/login', { state: { returnTo: location.pathname + '?' + joinTarget, intent: 'join' } })
    } else if (!currentUser.phoneVerified) {
      setShowPhoneModal(true)
    } else {
      setReviewing(true)
    }
  }

  function confirmJoin(selection: ProductSelection[]) {
    if (!g) return false
    const items = (g.products ?? []).flatMap((product) => {
      const entry = selection.find(({ productId }) => productId === product.id)
      return entry ? [{ product, qty: entry.qty }] : []
    })
    const saved = useGroupBuyStore.getState().joinGroupBuy(g.id, currentUser.id, currentUser.name, selection)
    if (!saved) return false
    try {
      sessionStorage.removeItem(`kabo:join:${id}`)
    } catch {
      // The participation has already been recorded.
    }
    setReviewing(false)
    setSuccess({
      quantity: items.reduce((sum, { qty }) => sum + qty, 0),
      payable: getParticipationPrice(items, g).payable,
    })
    return true
  }

  function openSource(url: string) {
    if (isWebUrl(url)) setLinkWarning(url)
  }
  return (
    <div className="detail-page">
      <button className="text-button back-button" onClick={() => navigate(-1)}><Icon name="arrowLeft" size={17} />返回上一頁</button>

      <header className="detail-heading">
        <div className="detail-eyebrow">
          <span>{merchant ?? g.category.join('・')}</span>
          {isActive && !isOpen ? <GroupBuyStatus status="已截止" /> : isOpen && g.currentAmount >= g.threshold
            ? <span className="group-status" data-status="已滿額">已滿額</span> : <GroupBuyStatus status={g.status} />}
        </div>
        <h1 ref={heading} tabIndex={-1}>{g.title}</h1>
        {effectiveIsSeller && <a className="text-button detail-mgmt-shortcut" href="#management"
          onClick={(event) => {
            event.preventDefault()
            const management = document.getElementById('management')
            management?.focus({ preventScroll: true })
            management?.scrollIntoView({ block: 'start' })
          }}>前往發起人管理</a>}
      </header>

      <div className="detail-grid">
        <div className="detail-info detail-products">
          {!!g.products?.length && (
            <section ref={productSection} className="detail-catalog" aria-label="可購買商品">
              {!chooseProductsInline && (cover || demoCover) && <div className="detail-cover"><CatalogMedia src={cover} demo={demoCover} /></div>}
              {draftError && <p className="field-error" role="alert">{draftError}</p>}
              {chooseProductsInline ? <>
                <ProductPicker key={focusedProductId} groupBuy={g} focusedProductId={focusedProductId}
                  initialSelection={draft ?? (focusedProductId && !quotaFull ? [{ productId: focusedProductId, qty: 1 }] : [])}
                  unavailableReason={joinUnavailable} onOpenSource={openSource} onDraft={() => setKeepPicker(true)}
                  onSave={confirmJoin} joinReview={{ active: reviewing, onRequest: requestJoin, onClose: () => setReviewing(false) }} />
                {hasRequestedJoin && quotaFull && (
                  <Link
                    className="text-button"
                    to={`/my-group-buys?tab=buying&back=${encodeURIComponent(location.pathname)}`}
                    style={{ fontSize: 13, marginTop: 4 }}
                  >
                    查看我參與的拼單
                  </Link>
                )}
              </> : <><h2>可購買商品</h2><ProductList groupBuy={g} focusedProductId={focusedProductId} onOpenSource={openSource} /></>}
            </section>
          )}
          {g.gift && <section className="detail-gift" aria-labelledby="buyer-gift-title">
            <h2 id="buyer-gift-title"><Icon name="gift" size={19} />買家贈品</h2>
            <p>{g.gift}</p>
          </section>}
        </div>

        <aside className="detail-summary" aria-label="拼單摘要">
          <div className="detail-summary__headline">
            <DiscountBadge discount={g} archived={!g.products?.length} />
            <GroupBuyActions groupBuy={g} />
          </div>
          <GroupBuyProgress amount={g.currentAmount} target={g.threshold} labelled />
          <div className="group-card__activity">
            <span><Icon name="users" size={16} />共 {g.buyerCount} 人參與</span>
            <time dateTime={g.deadline.toISOString()}><Icon name="clock" size={16} />截止 {formatDeadline(g.deadline)}</time>
          </div>
          {prospectiveBuyer && joinUnavailable && !chooseProductsInline && (
            <>
              <p className="detail-small">{joinUnavailable}{hasRequestedJoin && quotaFull ? ' 進行中及已截止的有效參與會占用名額。' : ''}</p>
              {hasRequestedJoin && quotaFull && (
                <Link
                  className="text-button"
                  to={`/my-group-buys?tab=buying&back=${encodeURIComponent(location.pathname)}`}
                  style={{ fontSize: 13 }}
                >
                  查看我參與的拼單
                </Link>
              )}
            </>
          )}
          {g.status === '已下單' && <p className="detail-small">{orderedStatusNote}</p>}
        </aside>

        <div className="detail-info detail-more">
          {(merchant || goal || g.description || g.note || g.cancelReason || (g.link && isWebUrl(g.link))) &&
            <section className="detail-event" aria-labelledby="activity-title">
              <h2 id="activity-title">活動資訊</h2>
              {merchant && <p>商店或平台 · {merchant}</p>}
              {goal && <section className="detail-goal" aria-label="活動滿額禮">
                {g.goalImageUrl && <CatalogMedia src={g.goalImageUrl} compact />}
                <div>
                  <h3>{goal}</h3>
                  <p className="detail-small">活動滿額禮歸發起人</p>
                </div>
              </section>}
              {g.description && <p className="detail-event__description">{g.description}</p>}
              {g.note && <p className="detail-event__description">{g.note}</p>}
              {g.cancelReason && <p>取消原因 · {g.cancelReason}</p>}
              {g.link && isWebUrl(g.link) && (
                <button className="text-button detail-url" onClick={() => openSource(g.link!)}>查看活動連結 <span aria-hidden="true">↗</span></button>
              )}
            </section>
          }
          <section className="detail-seller">
            <h2>發起人</h2>
            <OrganizerInfo groupBuy={g} detailed />
          </section>
        </div>
      </div>

      {currentUser.isLoggedIn && (effectiveIsSeller || hasJoined || hasExited) && (
        <div className="detail-actions">
          {effectiveIsSeller && <SellerActions key={g.id} group={g} onToast={showToast} />}
          {(hasJoined || hasExited) && <BuyerActions key={currentUser.id} group={g} userId={currentUser.id}
            isOpen={isOpen} onOpenSource={openSource} onToast={showToast} />}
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

      {showPhoneModal && currentUser.isLoggedIn && !currentUser.phoneVerified && prospectiveBuyer && !joinUnavailable && (
        <PhoneBindingModal onClose={() => setShowPhoneModal(false)} onSuccess={() => setReviewing(true)} />
      )}
      {success && <JoinSuccessDialog title={g.title} {...success}
        chatLink={effectiveIsSeller ? undefined : chatHref(g.id, currentUser.id)}
        onClose={() => {
          setSuccess(undefined)
          requestAnimationFrame(() => heading.current?.focus())
        }} />}

    </div>
  )
}

