import { create } from 'zustand'
import { useGlobalStore } from './globalStore'
import { useNotificationStore } from './notificationStore'
import { type ChatMessage, type ChatRoom, MOCK_CHAT_ROOMS } from '../mock/chat'

interface ChatStore {
  rooms: ChatRoom[]
  createRoom: (params: {
    groupBuyId: string
    groupBuyTitle: string
    groupBuyStatus: string
    sellerId: string
    sellerName: string
    buyerId: string
    buyerName: string
  }) => void
  updateRoomStatus: (groupBuyId: string, status: string) => void
  updateRoomTitle: (groupBuyId: string, title: string) => void
  endParticipation: (groupBuyId: string, buyerId: string, reason: NonNullable<ChatRoom['participationEnded']>) => void
  sendMessage: (roomId: string, senderId: string, senderName: string, text: string) => boolean
  markRead: (roomId: string, side: 'seller' | 'buyer') => void
}

export const useChatStore = create<ChatStore>((set, get) => ({
  rooms: MOCK_CHAT_ROOMS,

  createRoom: ({ groupBuyId, groupBuyTitle, groupBuyStatus, sellerId, sellerName, buyerId, buyerName }) => {
    const roomId = `${groupBuyId}__${buyerId}`
    // Avoid duplicates
    if (get().rooms.some((r) => r.id === roomId)) return
    const newRoom: ChatRoom = {
      id: roomId,
      groupBuyId,
      groupBuyTitle,
      groupBuyStatus,
      sellerId,
      sellerName,
      buyerId,
      buyerName,
      messages: [],
      unreadBySeller: 0,
      unreadByBuyer: 0,
    }
    set((s) => ({ rooms: [...s.rooms, newRoom] }))
  },

  updateRoomStatus: (groupBuyId, status) => {
    set((s) => ({
      rooms: s.rooms.map((r) => r.groupBuyId === groupBuyId ? { ...r, groupBuyStatus: status } : r),
    }))
  },

  updateRoomTitle: (groupBuyId, title) => set(({ rooms }) => ({
    rooms: rooms.map((room) => room.groupBuyId === groupBuyId ? { ...room, groupBuyTitle: title } : room),
  })),

  endParticipation: (groupBuyId, buyerId, reason) => set(({ rooms }) => ({
    rooms: rooms.map((room) => room.groupBuyId === groupBuyId && room.buyerId === buyerId
      ? { ...room, participationEnded: reason } : room),
  })),

  sendMessage: (roomId, senderId, senderName, text) => {
    const room = get().rooms.find((entry) => entry.id === roomId)
    const user = useGlobalStore.getState().currentUser
    const body = text.trim()
    if (!room || !navigator.onLine || !user.isLoggedIn || user.id !== senderId || !body || body.length > 1000 ||
        (room.sellerId !== senderId && room.buyerId !== senderId) || getReadOnlyReason(room)) return false

    const message: ChatMessage = {
      id: crypto.randomUUID(), senderId, senderName, text: body, createdAt: new Date(), read: false,
    }
    const isSeller = room.sellerId === senderId
    const updated = {
      ...room,
      messages: [...room.messages, message],
      unreadBySeller: room.unreadBySeller + Number(!isSeller),
      unreadByBuyer: room.unreadByBuyer + Number(isSeller),
    }
    set(({ rooms }) => ({ rooms: rooms.map((entry) => entry.id === roomId ? updated : entry) }))
    useNotificationStore.getState().addNotification({
      type: 'chat_message',
      title: '收到新訊息',
      body: `${senderName} 在「${room.groupBuyTitle}」傳送了一則訊息。`,
      linkTo: `/chat?${new URLSearchParams({ room: room.id })}`,
      targetUserId: isSeller ? room.buyerId : room.sellerId,
    })
    return true
  },

  markRead: (roomId, side) => {
    set((s) => ({
      rooms: s.rooms.map((r) => {
        if (r.id !== roomId) return r
        return {
          ...r,
          messages: r.messages.map((m) => m.senderId === (side === 'seller' ? r.buyerId : r.sellerId) ? { ...m, read: true } : m),
          unreadBySeller: side === 'seller' ? 0 : r.unreadBySeller,
          unreadByBuyer: side === 'buyer' ? 0 : r.unreadByBuyer,
        }
      }),
    }))
  },
}))

export function getReadOnlyReason(room: ChatRoom) {
  if (room.participationEnded === 'left') return '買家已退出拼單，聊天室僅供閱覽。'
  if (room.participationEnded === 'removed') return '買家已被移出拼單，聊天室僅供閱覽。'
  if (room.groupBuyStatus === '已完成') return '拼單已完成，聊天室僅供閱覽。'
  if (room.groupBuyStatus === '已取消') return '拼單已取消，聊天室僅供閱覽。'
}
