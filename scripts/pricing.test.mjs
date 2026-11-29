import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { transformWithOxc } from 'vite'

async function loadSource(relativePath) {
  const filename = fileURLToPath(new URL(relativePath, import.meta.url))
  const { code } = await transformWithOxc(await readFile(filename, 'utf8'), filename)
  return import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
}

const { getParticipationPrice, getProductOffer, validateGroupDiscount } = await loadSource('../src/core/utils/productPrice.ts')
const { getGroupProgress } = await loadSource('../src/core/utils/groupBuyPresentation.ts')

const product = (originalPrice) => ({ id: String(originalPrice), name: '商品', originalPrice })
const items = (...pairs) => pairs.map(([originalPrice, qty]) => ({ product: product(originalPrice), qty }))
const percentage = (discountValue) => ({ discountType: 'percentage', discountValue })
const amount = (discountValue) => ({ discountType: 'amount', discountValue })

for (const [label, selection, discount, expected] of [
  ['折數', items([850, 2]), percentage(7), [1700, 1190, 510]],
  ['每件固定折抵', items([850, 2]), amount(50), [1700, 1600, 100]],
  ['單件取位後乘數量', items([99.99, 3]), percentage(7), [299.97, 209.97, 90]],
  ['半分進位', items([10.05, 3]), percentage(5), [30.15, 15.09, 15.06]],
  ['多品項固定折抵', items([850, 2], [1200, 1]), amount(50), [2900, 2750, 150]],
  ['既有折抵金額的估價沿用輸入精度', items([10.05, 3]), amount(5.025), [30.15, 15.09, 15.06]],
]) {
  test(label, () => {
    const { contribution, payable, savings } = getParticipationPrice(selection, discount)
    assert.deepEqual([contribution, payable, savings], expected)
  })
}

test('固定折抵後每項商品的單價至少為 NT$1', () => {
  assert.equal(validateGroupDiscount(amount(99), [product(100)]), undefined)
  assert.match(validateGroupDiscount(amount(100), [product(100)]), /NT\$1/)
  assert.match(validateGroupDiscount(amount(29.01), [100, 50, 30].map(product)), /NT\$1/)
  assert.equal(validateGroupDiscount(amount(29), [100, 50, 30].map(product)), undefined)
})

test('折數優惠以取位後的單價驗證 NT$1 下限', () => {
  assert.match(validateGroupDiscount(percentage(5), [product(1.98)]), /NT\$1/)
  assert.equal(validateGroupDiscount(percentage(5), [product(1.99)]), undefined)
})

test('新發布的固定折抵最多兩位小數', () => {
  assert.match(validateGroupDiscount(amount(5.025), [product(10.05)]), /兩位小數/)
  assert.equal(validateGroupDiscount(amount(5.02), [product(10.05)]), undefined)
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
