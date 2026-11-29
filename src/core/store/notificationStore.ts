import { create } from 'zustand'
import { type Notification, type NotifType, MOCK_NOTIFICATIONS } from '../mock/notifications'

interface AddNotificationInput {
  type: NotifType
  title: string
  body: string
  linkTo: string
  targetUserId: string
}

interface NotificationStore {
  notifications: Notification[]
  addNotification: (input: AddNotificationInput) => void
  markRead: (id: string) => void
  markAllRead: (userId: string) => void
  unreadCount: (userId: string) => number
}

export const useNotificationStore = create<NotificationStore>((set, get) => ({
  notifications: MOCK_NOTIFICATIONS,

  addNotification: (input) => {
    const notif: Notification = {
      id: `n${crypto.randomUUID()}`,
      ...input,
      read: false,
      createdAt: new Date(),
    }
    set((s) => ({ notifications: [notif, ...s.notifications] }))
  },

  markRead: (id) =>
    set((s) => ({
      notifications: s.notifications.map((n) => n.id === id ? { ...n, read: true } : n),
    })),

  markAllRead: (userId) =>
    set((s) => ({
      notifications: s.notifications.map((n) => n.targetUserId === userId ? { ...n, read: true } : n),
    })),

  unreadCount: (userId) =>
    get().notifications.filter((n) => n.targetUserId === userId && !n.read).length,
}))
