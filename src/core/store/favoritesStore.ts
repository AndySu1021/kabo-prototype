import { create } from 'zustand'

const key = 'kabo_favorite_group_buys'

function readFavorites(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export const useFavoritesStore = create<{ ids: string[]; toggle: (id: string) => void }>((set) => ({
  ids: readFavorites(),
  toggle: (id) => set(({ ids }) => {
    const next = ids.includes(id) ? ids.filter((favorite) => favorite !== id) : [id, ...ids]
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* Favorites remain available in memory. */ }
    return { ids: next }
  }),
}))
