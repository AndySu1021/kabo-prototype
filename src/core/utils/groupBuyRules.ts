import { CATEGORY_OPTIONS, type GroupBuy, type GroupBuyCategory, type GroupBuyProduct } from '../mock/groupBuys'
import { priceToCents, validateGroupDiscount, type GroupBuyDiscount } from './productPrice'

export const SELLER_LIMIT = 3
export const BUYER_LIMIT = 5
export const imageFormats = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']
export const imageByteLimit = 5 * 1024 * 1024

export function countsTowardLimit(group: GroupBuy) {
  return group.status === '進行中' || group.status === '已截止'
}

export function isGroupOpen(group: GroupBuy, now: number) {
  return group.status === '進行中' && group.deadline.getTime() > now
}

export function isWebUrl(value: string) {
  return URL.canParse(value) && ['https:', 'http:'].includes(new URL(value).protocol)
}

function validImageUrl(value: string) {
  if (isWebUrl(value)) return true
  const match = /^data:(image\/[^;]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  if (!match || !imageFormats.includes(match[1])) return false
  const data = match[2]
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0
  return data.length % 4 === 0 && data.length * 3 / 4 - padding <= imageByteLimit
}

export function validOriginalPrice(price: string) {
  if (!/^\d+(\.\d{1,2})?$/.test(price) || !Number.isFinite(Number(price))) return false
  const cents = priceToCents(price)
  return cents > 0 && Number.isSafeInteger(cents) && cents === priceToCents(Number(price))
}

export function validateGroupInput(input: GroupBuyDiscount & {
  title: string
  category: GroupBuyCategory[]
  products?: GroupBuyProduct[]
  goal?: string
  goalImageUrl?: string
  threshold: number
  deadline: Date
  gift: string
  link?: string
  note?: string
}, existing?: GroupBuy) {
  if (!input.title.trim() || input.title.trim().length > 50 ||
      !input.goal?.trim() || input.goal.trim().length > 100 ||
      (input.goalImageUrl && !validImageUrl(input.goalImageUrl)) ||
      input.gift.length > 200 || (input.note?.length ?? 0) > 500 ||
      !Number.isFinite(input.threshold) || input.threshold <= 0 ||
      !Number.isSafeInteger(Math.round(input.threshold * 100)) ||
      !(input.deadline.getTime() > Date.now()) ||
      (input.link && !isWebUrl(input.link)) ||
      input.category.length < 1 || input.category.length > 3 ||
      new Set(input.category).size !== input.category.length ||
      input.category.some((category) => !CATEGORY_OPTIONS.includes(category))) return false

  if (!input.products?.length && (!existing || existing.products)) return false
  const products = input.products ?? []
  if (new Set(products.map(({ id }) => id)).size !== products.length || products.some((product) =>
    !product.name.trim() || product.name.trim().length > 50 || !validOriginalPrice(String(product.originalPrice)) ||
    (product.sourceUrl && !isWebUrl(product.sourceUrl)) ||
    (product.imageUrl && !validImageUrl(product.imageUrl))
  )) return false
  if (validateGroupDiscount(input, products)) return false

  if (!existing) return true
  if (input.threshold < existing.threshold && input.threshold < existing.currentAmount) return false
  const locked = new Set(existing.buyers.flatMap(({ items }) => items.map(({ productId }) => productId)))
  return (existing.products ?? []).every((product) => !locked.has(product.id) ||
    products.some((next) => next.id === product.id && next.name === product.name && next.originalPrice === product.originalPrice))
}
