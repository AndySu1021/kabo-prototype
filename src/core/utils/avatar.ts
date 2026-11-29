const BG_PALETTE = [
  '#6E1F5C', '#1d4ed8', '#15803d', '#c2410c',
  '#7c3aed', '#0891b2', '#b45309', '#be123c', '#0f766e', '#a21caf',
]

export function hashBgColor(name: string): string {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) & 0xffff
  return BG_PALETTE[h % BG_PALETTE.length]
}

export const PRESET_ANIMALS = ['🐱', '🐶', '🐼', '🐸', '🐧', '🦊', '🐨', '🦁', '🐯', '🐰']
