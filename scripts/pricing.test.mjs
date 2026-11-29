import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createServer, transformWithOxc } from 'vite'

async function loadSource(relativePath) {
  const filename = fileURLToPath(new URL(relativePath, import.meta.url))
  const { code } = await transformWithOxc(await readFile(filename, 'utf8'), filename)
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
}

const { getParticipationPrice, getProductOffer, lineDiscountedCents, validateGroupDiscount } = await loadSource('../src/core/utils/productPrice.ts')
const { getGroupProgress } = await loadSource('../src/core/utils/groupBuyPresentation.ts')

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true }, appType: 'custom', logLevel: 'silent' })
const { validOriginalPrice, validateReopenDeadline } = await vite.ssrLoadModule('/src/core/utils/groupBuyRules.ts')
await vite.close()

const product = (originalPrice) => ({ id: String(originalPrice), name: '商品', originalPrice })
const items = (...pairs) => pairs.map(([originalPrice, qty]) => ({ product: product(originalPrice), qty }))
const percentage = (discountValue) => ({ discountType: 'percentage', discountValue })
const amount = (discountValue) => ({ discountType: 'amount', discountValue })

for (const [label, selection, discount, expected] of [
  ['折數', items([850, 2]), percentage(7), [1700, 1190, 510]],
  ['每件固定折抵', items([850, 2]), amount(50), [1700, 1600, 100]],
  ['折數整元四捨五入：NT$360×3×9.2折=NT$994', items([360, 3]), percentage(9.2), [1080, 994, 86]],
  ['固定折抵明細 NT$390−NT$40=NT$350', items([390, 1]), amount(40), [390, 350, 40]],
  ['逐品項四捨五入後才加總', items([5, 1], [7, 1]), percentage(5), [12, 7, 5]],
  ['多品項固定折抵', items([850, 2], [1200, 1]), amount(50), [2900, 2750, 150]],
]) {
  test(label, () => {
    const { contribution, payable, savings } = getParticipationPrice(selection, discount)
    assert.deepEqual([contribution, payable, savings], expected)
  })
}

test('折後估價使用數量一，確認小計依品項數量計算', () => {
  assert.equal(getProductOffer(product(360), percentage(9.2)).unitPrice, 331)
  assert.equal(lineDiscountedCents(360, 3, percentage(9.2)), 99400)
})

test('固定折抵後每項商品的單價至少為 NT$1', () => {
  assert.equal(validateGroupDiscount(amount(99), [product(100)]), undefined)
  assert.match(validateGroupDiscount(amount(100), [product(100)]), /NT\$1/)
  assert.match(validateGroupDiscount(amount(30), [100, 50, 30].map(product)), /NT\$1/)
  assert.equal(validateGroupDiscount(amount(29), [100, 50, 30].map(product)), undefined)
})

test('折數優惠以取位後的單價驗證 NT$1 下限', () => {
  assert.match(validateGroupDiscount(percentage(5), [product(1)]), /NT\$1/)
  assert.equal(validateGroupDiscount(percentage(5), [product(2)]), undefined)
})

test('整元計價：固定折抵拒絕小數', () => {
  assert.equal(validateGroupDiscount(amount(5), [product(10)]), undefined)
  assert.match(validateGroupDiscount(amount(5.02), [product(10)]), /整數/)
  assert.match(validateGroupDiscount(amount(0.5), [product(10)]), /整數/)
})

test('整元計價：原價接受正整數', () => {
  assert.equal(validOriginalPrice('390'), true)
  assert.equal(validOriginalPrice('1'), true)
  assert.equal(validOriginalPrice('9999999'), true)
})

test('整元計價：原價拒絕小數', () => {
  assert.equal(validOriginalPrice('390.5'), false)
  assert.equal(validOriginalPrice('390.00'), false)
  assert.equal(validOriginalPrice('0.5'), false)
})

test('整元計價：原價拒絕零與負數', () => {
  assert.equal(validOriginalPrice('0'), false)
  assert.equal(validOriginalPrice('-1'), false)
  assert.equal(validOriginalPrice(''), false)
})

test('Reopen：新截止 > 現在且 >= 原截止 → 通過', () => {
  const now = Date.now()
  const original = new Date(now - 3600_000) // 原截止在 1 小時前（已過期）
  const newDeadline = new Date(now + 3600_000) // 1 小時後
  const group = { deadline: original }
  assert.equal(validateReopenDeadline(group, newDeadline, now), undefined)
})

test('Reopen：新截止 <= 現在 → 拒絕', () => {
  const now = Date.now()
  const original = new Date(now - 7200_000)
  const newDeadline = new Date(now - 1) // 1ms 前
  const group = { deadline: original }
  assert.match(validateReopenDeadline(group, newDeadline, now), /晚於現在/)
})

test('Reopen：新截止早於原截止（且仍 > 現在）→ 拒絕', () => {
  const now = Date.now()
  const original = new Date(now + 7200_000) // 原截止仍未到
  const newDeadline = new Date(now + 3600_000) // 晚於現在但早於原截止
  const group = { deadline: original }
  assert.match(validateReopenDeadline(group, newDeadline, now), /上次公告/)
})

test('Reopen：第二次重開不可早於第一次重開後的截止時間', () => {
  // 情境：手動截止（原截止仍未到），重開後 group.deadline = 新截止（未來），
  // 第二次嘗試重開需 >= 目前的 group.deadline
  const now = Date.now()
  const firstDeadline = new Date(now + 7200_000) // 原截止仍未到
  const newDeadline1 = new Date(now + 10800_000) // 第一次重開設的截止（晚於原截止）
  const groupAfterReopen = { deadline: newDeadline1, reopenDeadlines: [firstDeadline] }
  const validNew = new Date(newDeadline1.getTime() + 1000) // 晚於 newDeadline1 → OK
  assert.equal(validateReopenDeadline(groupAfterReopen, validNew, now), undefined)
  const tooEarly = new Date(newDeadline1.getTime() - 1) // 晚於 now 但早於 newDeadline1 → 擋
  assert.match(validateReopenDeadline(groupAfterReopen, tooEarly, now), /上次公告/)
})

test('Reopen：空截止時間 → 拒絕', () => {
  const now = Date.now()
  const group = { deadline: new Date(now - 3600_000) }
  assert.match(validateReopenDeadline(group, new Date(''), now), /有效/)
})

test('優惠與滿額無關，進度使用原價並保留超標金額', () => {
  for (const [qty, projected, payable, progress] of [
    [1, 7050, 595, { reached: false, remaining: 7950, percent: 47 }],
    [11, 15550, 6545, { reached: true, remaining: 0, percent: 100 }],
  ]) {
    const price = getParticipationPrice(items([850, qty]), percentage(7))
    assert.equal(6200 + price.contribution, projected)
    assert.equal(price.payable, payable)
    assert.deepEqual(getGroupProgress(projected, 15000), progress)
  }
  assert.equal(getProductOffer(product(850), percentage(7)).unitPrice, 595)
})
