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
  if (!/^\d+$/.test(price) || !Number.isFinite(Number(price))) return false
  const cents = priceToCents(price)
  return cents > 0 && Number.isSafeInteger(cents) && cents === priceToCents(Number(price))
}

export function validateReopenDeadline(group: { deadline: Date }, newDeadline: Date, now: number) {
  if (isNaN(newDeadline.getTime())) return '請輸入有效的截止時間。'
  if (newDeadline.getTime() <= now) return '新截止時間需晚於現在。'
  if (newDeadline.getTime() < group.deadline.getTime()) return '新截止時間不可早於上次公告的截止時間。'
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
  description?: string
  note?: string
}) {
  if (!input.title.trim() || input.title.trim().length > 50 ||
      (input.goal?.trim().length ?? 0) > 100 ||
      (input.goalImageUrl && !validImageUrl(input.goalImageUrl)) ||
      input.gift.length > 200 || (input.note?.length ?? 0) > 500 || (input.description?.length ?? 0) > 500 ||
      !Number.isFinite(input.threshold) || input.threshold <= 0 || !Number.isInteger(input.threshold) ||
      !Number.isSafeInteger(input.threshold) ||
      !(input.deadline.getTime() > Date.now()) ||
      (input.link && !isWebUrl(input.link)) ||
      input.category.length < 1 || input.category.length > 3 ||
      new Set(input.category).size !== input.category.length ||
      input.category.some((category) => !CATEGORY_OPTIONS.includes(category))) return false

  const products = input.products
  if (!products?.length) return false
  if (new Set(products.map(({ id }) => id)).size !== products.length || products.some((product) =>
    !product.name.trim() || product.name.trim().length > 50 || !validOriginalPrice(String(product.originalPrice)) ||
    (product.sourceUrl && !isWebUrl(product.sourceUrl)) ||
    (product.imageUrl && !validImageUrl(product.imageUrl))
  )) return false
  return !validateGroupDiscount(input, products)
}
