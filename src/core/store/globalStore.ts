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
  logout: () => void
  setDisplayName: (name: string) => void
  setAvatar: (dataUrl: string) => void
  setPhoneVerified: (phone: string) => void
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
    // Pre-seed a few mock numbers as already bound
    usedPhoneNumbers: new Set(['0912345678', '0987654321']),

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
    logout: () => set({ currentUser: MOCK_USERS.guest }),
    setDisplayName: (name) => updatePublicProfile({ name }),
    setAvatar: (avatar) => updatePublicProfile({ avatar }),
    setPhoneVerified: (phone) => updatePublicProfile({ phoneVerified: true }, phone),
    isPhoneUsed: (phone) => get().usedPhoneNumbers.has(phone),
  }
})
