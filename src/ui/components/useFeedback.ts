import { useSyncExternalStore } from 'react'
import { create } from 'zustand'

export const useToast = create<{
  message: string
  show: (message: string) => void
  dismiss: () => void
}>((set, get) => ({
  message: '',
  show: (message) => { if (get().message !== message) set({ message }) },
  dismiss: () => set({ message: '' }),
}))

function subscribeOnline(callback: () => void) {
  window.addEventListener('online', callback)
  window.addEventListener('offline', callback)
  return () => {
    window.removeEventListener('online', callback)
    window.removeEventListener('offline', callback)
  }
}

export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine)
}

