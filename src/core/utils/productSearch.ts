import type { GroupBuy, GroupBuyProduct } from '../mock/groupBuys'

function normalize(value: string) {
  return value.normalize('NFKC').toLocaleLowerCase()
}

export interface ProductSearchResult {
  product: GroupBuyProduct
  groupBuy: GroupBuy
  availability: string
  canJoin: boolean
  matchesProduct: boolean
}

export function searchProducts(groupBuys: GroupBuy[], query: string, now: number): ProductSearchResult[] {
  const terms = normalize(query.trim()).split(/\s+/).filter(Boolean)
  if (!terms.length) return []

  const results = groupBuys.flatMap((groupBuy) => {
    if (!groupBuy.products?.length || groupBuy.status === '已取消') return []

    const groupText = normalize([groupBuy.title, groupBuy.description, groupBuy.sellerName, ...groupBuy.category].join(' '))
    const matches = groupBuy.products.filter((product) => {
      const name = normalize(product.name)
      return terms.some((term) => name.includes(term)) &&
        terms.every((term) => name.includes(term) || groupText.includes(term))
    })
    const matchesProduct = matches.length > 0
    if (!matchesProduct && !terms.every((term) => groupText.includes(term))) return []

    const availability = groupBuy.status !== '進行中' ? groupBuy.status
      : groupBuy.deadline.getTime() <= now ? '已截止'
        : groupBuy.currentAmount >= groupBuy.threshold ? '已滿額' : '開放加入'
    const canJoin = availability === '開放加入'

    return (matchesProduct ? matches : groupBuy.products).map((product) => ({
      product, groupBuy, availability, canJoin, matchesProduct,
    }))
  })

  return results.sort((a, b) => Number(b.canJoin) - Number(a.canJoin) ||
    Number(b.matchesProduct) - Number(a.matchesProduct) || a.groupBuy.deadline.getTime() - b.groupBuy.deadline.getTime())
}
