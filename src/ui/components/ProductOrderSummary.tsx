import { useState } from 'react'
import type { BuyerEntry } from '../../core/mock/groupBuys'
import { formatProductPrice, productSubtotal } from '../../core/utils/productPrice'

export default function ProductOrderSummary({ buyers }: { buyers: BuyerEntry[] }) {
  const [manualCopy, setManualCopy] = useState(false)
  const [copied, setCopied] = useState(false)
  const totals = new Map<string, { name: string; originalPrice: number; qty: number }>()
  let hasLegacyItems = false

  for (const buyer of buyers) {
    for (const item of buyer.items) {
      if (item.originalPrice === undefined) {
        hasLegacyItems = true
        continue
      }
      const key = JSON.stringify([item.productId ?? item.name, item.originalPrice])
      const total = totals.get(key)
      if (total) total.qty += item.qty
      else totals.set(key, { name: item.name, originalPrice: item.originalPrice, qty: item.qty })
    }
  }

  const rows = [...totals.values()]
  const total = formatProductPrice(productSubtotal(rows))
  const text = [...rows.map((row) =>
    `${row.name} × ${row.qty}｜單件原價 ${formatProductPrice(row.originalPrice)}｜小計 ${formatProductPrice(productSubtotal([row]))}`),
  `原價合計 ${total}`].join('\n')

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setManualCopy(false)
    } catch {
      setCopied(false)
      setManualCopy(true)
    }
  }

  return <>
    {hasLegacyItems && <p className="detail-small">部分舊選購未記錄單件原價，請在「依買家查看」核對。</p>}
    {rows.length ? <>
      <ul className="management-buyers">
        {[...totals].map(([key, row]) => <li key={key}>
          <div>
            <strong>{row.name} × {row.qty}</strong>
            <p>單件原價 {formatProductPrice(row.originalPrice)} · 小計 {formatProductPrice(productSubtotal([row]))}</p>
          </div>
        </li>)}
      </ul>
      <p><strong>原價合計 {total}</strong></p>
      <button type="button" className="button button--secondary" onClick={() => void copy()}>複製商品清單</button>
      {copied && <p role="status">已複製商品清單。</p>}
      {manualCopy && <label className="group-form__field">請手動複製商品清單
        <textarea className="control" value={text} readOnly ref={(field) => { field?.focus(); field?.select() }} />
      </label>}
    </> : <p className="detail-small">目前沒有可彙總的商品。</p>}
  </>
}
