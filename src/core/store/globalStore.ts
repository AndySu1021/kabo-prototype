import { create } from 'zustand'

export type UserRole = 'seller' | 'buyer-joined' | 'buyer-unjoined' | 'guest'

export interface CurrentUser {
  id: string
  name: string
  avatar: string
  role: UserRole
  isLoggedIn: boolean
  phoneVerified: boolean
}

const MOCK_USERS: Record<UserRole, CurrentUser> = {
  seller: {
    id: 'u001',
    name: '王小明',
    avatar: '',
    role: 'seller',
    isLoggedIn: true,
    phoneVerified: true,
  },
  'buyer-joined': {
    id: 'u002',
    name: '陳小花',
    avatar: '',
    role: 'buyer-joined',
    isLoggedIn: true,
    phoneVerified: true,
  },
  'buyer-unjoined': {
    id: 'u003',
    name: '林大偉',
    avatar: '',
    role: 'buyer-unjoined',
    isLoggedIn: true,
    phoneVerified: true,
  },
  guest: {
    id: '',
    name: '',
    avatar: '',
    role: 'guest',
    isLoggedIn: false,
    phoneVerified: false,
  },
}

interface GlobalStore {
  currentUser: CurrentUser
  usedPhoneNumbers: Set<string>
  setRole: (role: UserRole) => void
  login: (name: string, phoneVerified?: boolean) => void
  logout: () => void
  setDisplayName: (name: string) => void
  setAvatar: (dataUrl: string) => void
  setPhoneVerified: (phone: string) => void
  isPhoneUsed: (phone: string) => boolean
}

export const useGlobalStore = create<GlobalStore>((set, get) => ({
  currentUser: MOCK_USERS.guest,
  // Pre-seed a few mock numbers as already bound
  usedPhoneNumbers: new Set(['0912345678', '0987654321']),

  setRole: (role) => set({ currentUser: MOCK_USERS[role] }),
  login: (name, phoneVerified = false) =>
    set({
      currentUser: {
        id: 'u' + Date.now(),
        name,
        avatar: '',
        role: 'buyer-unjoined',
        isLoggedIn: true,
        phoneVerified,
      },
    }),
  logout: () => set({ currentUser: MOCK_USERS.guest }),
  setDisplayName: (name) =>
    set((s) => ({ currentUser: { ...s.currentUser, name } })),
  setAvatar: (dataUrl) =>
    set((s) => ({ currentUser: { ...s.currentUser, avatar: dataUrl } })),
  setPhoneVerified: (phone) =>
    set((s) => ({
      currentUser: { ...s.currentUser, phoneVerified: true },
      usedPhoneNumbers: new Set([...s.usedPhoneNumbers, phone]),
    })),
  isPhoneUsed: (phone) => get().usedPhoneNumbers.has(phone),
}))
