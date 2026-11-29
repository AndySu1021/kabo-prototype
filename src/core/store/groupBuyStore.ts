import { create } from 'zustand'
import { type BuyerEntry, type GroupBuy, type GroupBuyCategory, type GroupBuyProduct, type GroupBuyStatus, type ProductSelection, MOCK_GROUP_BUYS } from '../mock/groupBuys'
import type { NotifType } from '../mock/notifications'
import { BUYER_LIMIT, SELLER_LIMIT, countsTowardLimit, isGroupOpen, validateGroupInput, validateReopenDeadline } from '../utils/groupBuyRules'
import { formatProductPrice, productSubtotal } from '../utils/productPrice'
import { formatDeadline } from '../utils/time'
import { useChatStore } from './chatStore'
import { useGlobalStore } from './globalStore'
import { useNotificationStore } from './notificationStore'

export interface CreateGroupBuyInput {
  title: string
  description?: string
  merchantName?: string
  products?: GroupBuyProduct[]
  category: GroupBuyCategory[]
  goal?: string
  goalImageUrl?: string
  discountType: 'percentage' | 'amount'
  discountValue: number
  threshold: number
  gift: string
  deadline: Date
  link?: string
  note?: string
}

function canAct(userId: string, requirePhone = false) {
  const user = useGlobalStore.getState().currentUser
  return navigator.onLine && user.isLoggedIn && user.id === userId && (!requirePhone || user.phoneVerified)
}

function resolveProducts(products: GroupBuyProduct[], selection: ProductSelection[]) {
  const items = selection.flatMap(({ productId, qty }) => {
    const product = products.find((entry) => entry.id === productId)
    if (!product || !Number.isSafeInteger(qty) || qty < 1) return []
    return [{ productId, name: product.name, originalPrice: product.originalPrice, qty }]
  })
  const amount = productSubtotal(items)
  if (!items.length || items.length !== selection.length || new Set(items.map((item) => item.productId)).size !== items.length ||
      amount <= 0 || !Number.isSafeInteger(Math.round(amount * 100))) return null
  return { items, confirmedAmount: amount }
}

function recordChange(group: GroupBuy, buyers: BuyerEntry[], delta: number) {
  return {
    ...group,
    buyers,
    buyerCount: group.buyerCount + buyers.length - group.buyers.length,
    currentAmount: (Math.round(group.currentAmount * 100) + Math.round(delta * 100)) / 100,
  }
}

function notify(type: NotifType, title: string, body: string, group: GroupBuy, targetUserId: string) {
  useNotificationStore.getState().addNotification({ type, title, body, linkTo: `/group-buy/${group.id}`, targetUserId })
}

function notifyThreshold(previous: GroupBuy, updated: GroupBuy, sellerUpdate?: string) {
  const wasReached = previous.currentAmount >= previous.threshold
  const isReached = updated.currentAmount >= updated.threshold
  if (wasReached === isReached) return false

  if (isReached) {
    const recipients = new Set([updated.sellerId, ...updated.buyers.map(({ userId }) => userId)])
    const body = `「${updated.title}」已達到 ${formatProductPrice(updated.threshold)} 的滿額門檻。`
    for (const userId of recipients) {
      notify('group_reached', '拼單已達標！', userId === updated.sellerId && sellerUpdate ? sellerUpdate + body : body, updated, userId)
    }
  } else {
    const body = `「${updated.title}」已低於 ${formatProductPrice(updated.threshold)} 的滿額門檻。`
    notify('group_below_threshold', '拼單低於滿額門檻', sellerUpdate ? sellerUpdate + body : body, updated, updated.sellerId)
  }
  return true
}

interface GroupBuyStore {
  groupBuys: GroupBuy[]
  /** Set of "groupId:userId" keys that have already received a deadline reminder. */
  deadlineReminderSent: Set<string>
  createGroupBuy: (input: CreateGroupBuyInput, sellerId: string, sellerName: string) => GroupBuy | null
  updateStatus: (id: string, status: GroupBuyStatus, options?: { cancelReason?: string }) => boolean
  reopenGroupBuy: (id: string, newDeadline: Date) => boolean
  closeExpired: () => void
  checkDeadlineReminders: (now?: number) => void
  joinGroupBuy: (id: string, userId: string, name: string, items: ProductSelection[]) => boolean
  updateBuyerItems: (id: string, userId: string, items: ProductSelection[]) => boolean
  leaveGroupBuy: (id: string, userId: string) => boolean
  removeBuyer: (id: string, userId: string) => boolean
}

const statusTransitions: Record<GroupBuyStatus, GroupBuyStatus[]> = {
  進行中: ['已截止', '已取消'],
  已截止: ['已下單', '已取消'],
  已下單: ['已完成', '已取消'],
  已完成: [],
  已取消: [],
}

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000

export const useGroupBuyStore = create<GroupBuyStore>((set, get) => {
  function save(group: GroupBuy) {
    set(({ groupBuys }) => ({ groupBuys: groupBuys.map((entry) => entry.id === group.id ? group : entry) }))
  }

  function setStatus(group: GroupBuy, status: GroupBuyStatus, options?: { cancelReason?: string }) {
    save({ ...group, status, cancelReason: status === '已取消' ? options?.cancelReason : undefined })
    useChatStore.getState().updateRoomStatus(group.id, status)
    const buyers = new Set(group.buyers.map(({ userId }) => userId))
    if (status === '已截止') buyers.add(group.sellerId)
    const events: Record<GroupBuyStatus, NotifType | undefined> = {
      進行中: undefined,
      已截止: 'group_closed',
      已下單: undefined,
      已完成: 'group_completed',
      已取消: 'group_cancelled',
    }
    const event = events[status]
    if (!event) return
    const title = `拼單${status}`
    const reason = status === '已取消' && options?.cancelReason ? ` 原因：${options.cancelReason}` : ''
    for (const userId of buyers) notify(event, title, `「${group.title}」${title}。${reason}`, group, userId)
  }

  function endParticipation(id: string, userId: string, removed: boolean) {
    const group = get().groupBuys.find((entry) => entry.id === id)
    const buyer = group?.buyers.find((entry) => entry.userId === userId)
    if (!group || !buyer) return false
    if (removed ? !canAct(group.sellerId) || userId === group.sellerId || !countsTowardLimit(group)
      : !canAct(userId) || !isGroupOpen(group, Date.now())) return false
    const updated = recordChange(group, group.buyers.filter((entry) => entry.userId !== userId), -buyer.confirmedAmount)
    save({ ...updated, exitedUserIds: [...group.exitedUserIds, userId] })
    if (userId !== group.sellerId) useChatStore.getState().endParticipation(id, buyer, removed ? 'removed' : 'left')
    const sellerUpdate = !removed && userId !== group.sellerId ? `${buyer.name} 已退出「${group.title}」。` : undefined
    const crossedThreshold = notifyThreshold(group, updated, sellerUpdate)
    if (removed) notify('buyer_removed', '你被移出拼單', `你已被移出「${group.title}」。`, group, userId)
    else if (sellerUpdate && !crossedThreshold) notify('buyer_left', '買家退出拼單', sellerUpdate, group, group.sellerId)
    return true
  }

  return {
    groupBuys: MOCK_GROUP_BUYS,
    deadlineReminderSent: new Set<string>(),

    checkDeadlineReminders: (now = Date.now()) => {
      const { groupBuys, deadlineReminderSent } = get()
      const newSent = new Set(deadlineReminderSent)
      let changed = false
      for (const group of groupBuys) {
        if (group.status !== '進行中') continue
        const remaining = group.deadline.getTime() - now
        if (remaining <= 0 || remaining > REMINDER_WINDOW_MS) continue
        const recipients = new Set([group.sellerId, ...group.buyers.map(({ userId }) => userId)])
        const deadlineStr = formatDeadline(group.deadline)
        for (const userId of recipients) {
          const key = `${group.id}:${userId}`
          if (newSent.has(key)) continue
          const isSeller = userId === group.sellerId
          const body = isSeller
            ? `你發起的「${group.title}」將於 ${deadlineStr} 截止。請在截止前確認目前的拼單進度。`
            : `你參與的「${group.title}」將於 ${deadlineStr} 截止。如需修改品項或退出，請在截止前處理。`
          notify('deadline_reminder', '拼單即將截止', body, group, userId)
          newSent.add(key)
          changed = true
        }
      }
      if (changed) set({ deadlineReminderSent: newSent })
    },

    createGroupBuy: (input, sellerId, sellerName) => {
      const { groupBuys } = get()
      if (!canAct(sellerId, true) || !validateGroupInput(input) ||
          groupBuys.filter((group) => group.sellerId === sellerId && countsTowardLimit(group)).length >= SELLER_LIMIT) return null
      const group: GroupBuy = {
        ...input,
        id: crypto.randomUUID(), sellerId, sellerName, sellerCompletedCount: 0,
        status: '進行中', currentAmount: 0, buyerCount: 0, buyers: [], exitedUserIds: [], createdAt: new Date(),
      }
      set({ groupBuys: [group, ...groupBuys] })
      return group
    },

    updateStatus: (id, status, options) => {
      const group = get().groupBuys.find((entry) => entry.id === id)
      if (!group || !canAct(group.sellerId) || !statusTransitions[group.status].includes(status)) return false
      setStatus(group, status, options)
      return true
    },

    reopenGroupBuy: (id, newDeadline) => {
      const group = get().groupBuys.find((entry) => entry.id === id)
      if (!group || !canAct(group.sellerId) || group.status !== '已截止') return false
      if (validateReopenDeadline(group, newDeadline, Date.now())) return false
      const updated: GroupBuy = {
        ...group,
        status: '進行中',
        deadline: newDeadline,
        reopenDeadlines: [...(group.reopenDeadlines ?? []), group.deadline],
      }
      save(updated)
      useChatStore.getState().updateRoomStatus(id, '進行中')
      const buyers = new Set(group.buyers.map(({ userId }) => userId))
      const body = `「${group.title}」已重新開啟，截止時間：${newDeadline.toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' })}。`
      for (const userId of buyers) notify('group_reopened', '拼單重新開啟', body, group, userId)
      return true
    },

    closeExpired: () => {
      const now = Date.now()
      for (const group of get().groupBuys) {
        if (group.status === '進行中' && !isGroupOpen(group, now)) setStatus(group, '已截止')
      }
    },

    joinGroupBuy: (id, userId, name, selection) => {
      const { groupBuys } = get()
      const group = groupBuys.find((entry) => entry.id === id)
      if (!group?.products || !canAct(userId, true) || !isGroupOpen(group, Date.now()) ||
          group.currentAmount >= group.threshold || group.exitedUserIds.includes(userId) ||
          group.buyers.some((buyer) => buyer.userId === userId) ||
          groupBuys.filter((entry) => countsTowardLimit(entry) &&
            entry.buyers.some((buyer) => buyer.userId === userId)).length >= BUYER_LIMIT) return false

      const details = resolveProducts(group.products, selection)
      if (!details) return false
      const updated = recordChange(group, [...group.buyers, { ...details, userId, name, joinedAt: new Date() }], details.confirmedAmount)
      if (!Number.isSafeInteger(Math.round(updated.currentAmount * 100))) return false
      save(updated)
      if (userId !== group.sellerId) {
        useChatStore.getState().createRoom({
          groupBuyId: id, groupBuyTitle: group.title, groupBuyStatus: group.status,
          sellerId: group.sellerId, sellerName: group.sellerName, buyerId: userId, buyerName: name,
        })
      }
      const sellerUpdate = userId !== group.sellerId ? `${name} 加入了「${group.title}」。` : undefined
      if (!notifyThreshold(group, updated, sellerUpdate) && sellerUpdate) {
        notify('buyer_joined', '新買家加入你的拼單', sellerUpdate, group, group.sellerId)
      }
      return true
    },

    updateBuyerItems: (id, userId, selection) => {
      const group = get().groupBuys.find((entry) => entry.id === id)
      const buyer = group?.buyers.find((entry) => entry.userId === userId)
      if (!group?.products || !buyer || !canAct(userId) || !isGroupOpen(group, Date.now())) return false
      const details = resolveProducts(group.products, selection)
      if (!details) return false
      if (details.items.length === buyer.items.length && details.items.every(({ productId, qty }) =>
        buyer.items.some((item) => item.productId === productId && item.qty === qty))) return true
      const updated = recordChange(group, group.buyers.map((entry) => entry.userId === userId ? { ...entry, ...details } : entry), details.confirmedAmount - buyer.confirmedAmount)
      if (!Number.isSafeInteger(Math.round(updated.currentAmount * 100))) return false
      save(updated)
      const sellerUpdate = userId !== group.sellerId ? `${buyer.name} 修改了「${group.title}」的選購品項。` : undefined
      if (!notifyThreshold(group, updated, sellerUpdate) && sellerUpdate) {
        notify('buyer_items_updated', '買家修改了品項', sellerUpdate, group, group.sellerId)
      }
      return true
    },

    leaveGroupBuy: (id, userId) => endParticipation(id, userId, false),
    removeBuyer: (id, userId) => endParticipation(id, userId, true),
  }
})
