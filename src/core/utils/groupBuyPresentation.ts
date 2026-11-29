import type { GroupBuy } from '../mock/groupBuys'

export const orderedStatusNote = '已下單，等待發起人標記完成'

export function getGoalName(groupBuy: Pick<GroupBuy, 'goal'>) {
  const goal = groupBuy.goal?.trim()
  return goal && goal !== '無' ? goal : undefined
}

export function getMerchantName(groupBuy: GroupBuy) {
  if (groupBuy.merchantName) return groupBuy.merchantName
  if (!groupBuy.link || !URL.canParse(groupBuy.link)) return undefined
  const domain = new URL(groupBuy.link).hostname.replace(/^www\./, '')
  return domain === 'weverseshop.io' || domain === 'shop.weverse.io' ? 'Weverse Shop' : domain
}

export function getGroupProgress(amount: number, target: number) {
  const cents = Math.round(amount * 100)
  const targetCents = Math.round(target * 100)
  const reached = targetCents > 0 && cents >= targetCents
  return {
    reached,
    remaining: Math.max(0, targetCents - cents) / 100,
    percent: reached ? 100 : targetCents > 0 ? Math.max(0, Math.min(99, Math.round(cents * 100 / targetCents))) : 0,
  }
}

export function getProjectedGroupAmount(currentAmount: number, contribution: number, previousContribution = 0) {
  return (Math.round(currentAmount * 100) + Math.round(contribution * 100) -
    Math.round(previousContribution * 100)) / 100
}

export function getGroupBuyCardStatus(group: GroupBuy, now = Date.now()) {
  if (group.status !== '進行中') return group.status
  if (group.deadline.getTime() <= now) return '已截止'
  return group.currentAmount >= group.threshold ? '已滿額' : '進行中'
}

