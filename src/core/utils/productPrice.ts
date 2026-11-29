import type { GroupBuy, GroupBuyProduct } from '../mock/groupBuys'

const priceFormat = new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 0 })

export function formatProductPrice(amount: number): string {
  return `NT$${priceFormat.format(amount)}`
}

export function productSubtotal(items: { originalPrice: number; qty: number }[]): number {
  return items.reduce((sum, item) => sum + priceToCents(item.originalPrice) * item.qty, 0) / 100
}

export type GroupBuyDiscount = Pick<GroupBuy, 'discountType' | 'discountValue'>

function decimalRatio(value: number | string) {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const [whole, fraction = ''] = mantissa.split('.')
  const places = fraction.length - Number(exponent)
  const digits = BigInt(whole + fraction)
  return places < 0
    ? { numerator: digits * 10n ** BigInt(-places), denominator: 1n }
    : { numerator: digits, denominator: 10n ** BigInt(places) }
}

export function priceToCents(value: number | string) {
  const { numerator, denominator } = decimalRatio(value)
  const sign = numerator < 0n ? -1n : 1n
  return Number(sign * ((200n * sign * numerator + denominator) / (2n * denominator)))
}

function discountedCents(originalPrice: number, { discountType, discountValue }: GroupBuyDiscount) {
  const original = BigInt(priceToCents(originalPrice))
  const { numerator, denominator } = decimalRatio(discountValue)
  const scale = discountType === 'percentage' ? denominator * 10n : denominator
  const amount = discountType === 'percentage' ? original * numerator : original * denominator - numerator * 100n
  return Number((2n * amount + scale) / (2n * scale))
}

export function lineDiscountedCents(originalPrice: number, qty: number, discount: GroupBuyDiscount) {
  const { discountType, discountValue } = discount
  const totalCents = BigInt(priceToCents(originalPrice)) * BigInt(qty)
  const { numerator, denominator } = decimalRatio(discountValue)
  if (discountType === 'percentage') {
    // discountValue in 折 (e.g. 9.2 means pay 92%), so scale = denominator * 10
    const scale = denominator * 10n
    // totalCents * numerator / scale = payable fractional cents
    // Round to nearest 100 cents (whole NTD): (fractional_cents + 50) / 100 * 100
    const fractionalCents = totalCents * numerator
    const roundedNtd = (fractionalCents + scale * 50n) / (scale * 100n)
    return Number(roundedNtd * 100n)
  }
  const payableCents = totalCents * denominator - numerator * 100n * BigInt(qty)
  return Number(((payableCents + denominator * 50n) / (denominator * 100n)) * 100n)
}

export function validateGroupDiscount(discount: GroupBuyDiscount, products: Pick<GroupBuyProduct, 'originalPrice'>[]) {
  const { discountType, discountValue } = discount
  if (discountType === 'percentage' && !(discountValue >= 0.1 && discountValue <= 9.9)) return '折數須介於 0.1 至 9.9。'
  if (discountType === 'amount') {
    if (!Number.isFinite(discountValue) || discountValue <= 0) return '折抵金額須大於 0。'
    const { denominator } = decimalRatio(discountValue)
    if (denominator > 1n) return '折抵金額須為整數（整元 NTD）。'
  }
  if (products.some(({ originalPrice }) => discountedCents(originalPrice, discount) < 100)) {
    return '每件商品折後單價至少須為 NT$1。請調整原價或優惠。'
  }
}

export function getProductOffer(product: Pick<GroupBuyProduct, 'originalPrice'>, discount: GroupBuyDiscount) {
  const unitPrice = lineDiscountedCents(product.originalPrice, 1, discount) / 100
  return { label: '折後估價', value: formatProductPrice(unitPrice), unitPrice }
}

export function getParticipationPrice(items: { product: GroupBuyProduct; qty: number }[], discount: GroupBuyDiscount) {
  let originalCents = 0
  let payableCents = 0
  for (const { product, qty } of items) {
    originalCents += priceToCents(product.originalPrice) * qty
    payableCents += lineDiscountedCents(product.originalPrice, qty, discount)
  }
  return {
    contribution: originalCents / 100,
    payable: payableCents / 100,
    savings: (originalCents - payableCents) / 100,
  }
}
