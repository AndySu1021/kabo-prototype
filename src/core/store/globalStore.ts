import { create } from 'zustand'

export type UserRole = 'seller' | 'buyer-joined' | 'buyer-unjoined' | 'guest'

export interface PublicProfile {
  name: string
  avatar: string
  phoneVerified: boolean
  joinedYear: number
}

export interface CurrentUser {
  id: string
  name: string
  avatar: string
  role: UserRole
  isLoggedIn: boolean
  phoneVerified: boolean
  phone?: string
  googleLinked?: boolean
  googleOnly?: boolean
}

const MOCK_USERS: Record<UserRole, CurrentUser> = {
  seller: {
    id: 'u001',
    name: '王小明',
    avatar: '',
    role: 'seller',
    isLoggedIn: true,
    phoneVerified: true,
    phone: '0912345678',
  },
  'buyer-joined': {
    id: 'u002',
    name: '陳小花',
    avatar: '',
    role: 'buyer-joined',
    isLoggedIn: true,
    phoneVerified: true,
    phone: '0987654321',
  },
  'buyer-unjoined': {
    id: 'u003',
    name: '林大偉',
    avatar: '',
    role: 'buyer-unjoined',
    isLoggedIn: true,
    phoneVerified: true,
    phone: '0900000123',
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

const mockProfiles: Record<string, PublicProfile> = {
  u001: { name: MOCK_USERS.seller.name, avatar: '', phoneVerified: true, joinedYear: 2023 },
  u002: { name: MOCK_USERS['buyer-joined'].name, avatar: '', phoneVerified: true, joinedYear: 2024 },
  u003: { name: MOCK_USERS['buyer-unjoined'].name, avatar: '', phoneVerified: true, joinedYear: 2025 },
}

interface GlobalStore {
  currentUser: CurrentUser
  publicProfiles: Record<string, PublicProfile>
  usedPhoneNumbers: Set<string>
  setRole: (role: UserRole) => void
  login: (name: string, phoneVerified?: boolean) => void
  loginGoogle: (name: string, googleOnly: boolean) => void
  linkGoogle: () => void
  logout: () => void
  setDisplayName: (name: string) => void
  setAvatar: (dataUrl: string) => void
  setPhoneVerified: (phone: string) => void
  replacePhone: (newPhone: string) => void
  isPhoneUsed: (phone: string) => boolean
}

export const useGlobalStore = create<GlobalStore>((set, get) => {
  function updatePublicProfile(values: Partial<PublicProfile>, verifiedPhone?: string) {
    const { currentUser, publicProfiles, usedPhoneNumbers } = get()
    if (!currentUser.isLoggedIn) return
    const profile = publicProfiles[currentUser.id] ?? {
      name: currentUser.name, avatar: currentUser.avatar, phoneVerified: currentUser.phoneVerified,
      joinedYear: new Date().getFullYear(),
    }
    set({
      currentUser: { ...currentUser, ...values },
      publicProfiles: { ...publicProfiles, [currentUser.id]: { ...profile, ...values } },
      usedPhoneNumbers: verifiedPhone ? new Set([...usedPhoneNumbers, verifiedPhone]) : usedPhoneNumbers,
    })
  }

  return {
    currentUser: MOCK_USERS.guest,
    publicProfiles: mockProfiles,
    usedPhoneNumbers: new Set(['0912345678', '0987654321', '0900000123']),

    setRole: (role) => {
      const user = MOCK_USERS[role]
      const profile = get().publicProfiles[user.id]
      set({ currentUser: profile ? { ...user, name: profile.name, avatar: profile.avatar, phoneVerified: profile.phoneVerified } : user })
    },
    login: (name, phoneVerified = false) => {
      const id = 'u' + crypto.randomUUID()
      const profile = { name, avatar: '', phoneVerified, joinedYear: new Date().getFullYear() }
      set(({ publicProfiles }) => ({
        currentUser: { id, name, avatar: '', role: 'buyer-unjoined', isLoggedIn: true, phoneVerified },
        publicProfiles: { ...publicProfiles, [id]: profile },
      }))
    },
    loginGoogle: (name, googleOnly) => {
      const id = 'u' + crypto.randomUUID()
      const profile = { name, avatar: '', phoneVerified: false, joinedYear: new Date().getFullYear() }
      set(({ publicProfiles }) => ({
        currentUser: { id, name, avatar: '', role: 'buyer-unjoined', isLoggedIn: true, phoneVerified: false, googleOnly, googleLinked: googleOnly },
        publicProfiles: { ...publicProfiles, [id]: profile },
      }))
    },
    linkGoogle: () => {
      const { currentUser } = get()
      if (!currentUser.isLoggedIn) return
      set({ currentUser: { ...currentUser, googleLinked: true, googleOnly: false } })
    },
    logout: () => set({ currentUser: MOCK_USERS.guest }),
    setDisplayName: (name) => updatePublicProfile({ name }),
    setAvatar: (avatar) => updatePublicProfile({ avatar }),
    setPhoneVerified: (phone) => {
      const { currentUser, publicProfiles, usedPhoneNumbers } = get()
      if (!currentUser.isLoggedIn) return
      const profile = publicProfiles[currentUser.id] ?? {
        name: currentUser.name, avatar: currentUser.avatar, phoneVerified: currentUser.phoneVerified,
        joinedYear: new Date().getFullYear(),
      }
      set({
        currentUser: { ...currentUser, phoneVerified: true, phone },
        publicProfiles: { ...publicProfiles, [currentUser.id]: { ...profile, phoneVerified: true } },
        usedPhoneNumbers: new Set([...usedPhoneNumbers, phone]),
      })
    },
    replacePhone: (newPhone) => {
      const { currentUser, usedPhoneNumbers } = get()
      if (!currentUser.isLoggedIn) return
      const nextUsed = new Set(usedPhoneNumbers)
      if (currentUser.phone) nextUsed.delete(currentUser.phone)
      nextUsed.add(newPhone)
      const profile = get().publicProfiles[currentUser.id]
      set({
        currentUser: { ...currentUser, phone: newPhone },
        publicProfiles: profile ? { ...get().publicProfiles, [currentUser.id]: { ...profile } } : get().publicProfiles,
        usedPhoneNumbers: nextUsed,
      })
    },
    isPhoneUsed: (phone) => get().usedPhoneNumbers.has(phone),
  }
})
