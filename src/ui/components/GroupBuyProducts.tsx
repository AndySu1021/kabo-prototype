import { useEffect, useId, useRef, useState } from 'react'
import type { GroupBuy, GroupBuyProduct, ProductSelection } from '../../core/mock/groupBuys'
import { demoProductImages } from '../../core/mock/demoProductImages'
import { getGroupProgress, getProjectedGroupAmount } from '../../core/utils/groupBuyPresentation'
import { formatProductPrice, getParticipationPrice } from '../../core/utils/productPrice'
import CatalogMedia from './CatalogMedia'
import Icon from './Icon'
import ParticipationReview from './ParticipationReview'
import PriceDisplay from './PriceDisplay'
import { useOnline } from './useFeedback'

function parseQuantity(value: string) {
  const quantity = Number(value)
  return /^\d+$/.test(value) && Number.isSafeInteger(quantity) && quantity > 0 ? quantity : NaN
}

function Thumbnail({ product, groupId }: { product: GroupBuyProduct; groupId: string }) {
  return <CatalogMedia compact src={product.imageUrl} demo={demoProductImages[`${groupId}:${product.id}`]} />
}

function ProductSource({ product, onOpenSource }: { product: GroupBuyProduct; onOpenSource: (url: string) => void }) {
  const sourceUrl = product.sourceUrl
  if (!sourceUrl) return null
  return (
    <button type="button" className="icon-button product-row__source" aria-label={`查看 ${product.name} 的商品來源`}
      onClick={() => onOpenSource(sourceUrl)}><Icon name="external" /></button>
  )
}

export function ProductList({ groupBuy, focusedProductId, onOpenSource }: {
  groupBuy: GroupBuy
  focusedProductId?: string
  onOpenSource: (url: string) => void
}) {
  return (
    <ul className="product-list">
      {groupBuy.products?.map((product) => (
        <li className="product-row" key={product.id} data-focused-product={product.id === focusedProductId || undefined}>
          <Thumbnail product={product} groupId={groupBuy.id} />
          <div className="product-row__name">
            <strong>{product.name}</strong>
            <PriceDisplay product={product} discount={groupBuy} />
          </div>
          <ProductSource product={product} onOpenSource={onOpenSource} />
        </li>
      ))}
    </ul>
  )
}

export function ProductPicker({ groupBuy, focusedProductId, initialSelection = [], previousContribution, unavailableReason, onOpenSource, onDraft, onSave, onCancel, joinReview }: {
  groupBuy: GroupBuy
  focusedProductId?: string
  initialSelection?: ProductSelection[]
  previousContribution?: number
  unavailableReason?: string
  onOpenSource: (url: string) => void
  onDraft?: () => void
  onSave: (selection: ProductSelection[]) => boolean
  onCancel?: () => void
  joinReview?: {
    active: boolean
    onRequest: (selection: ProductSelection[]) => void
    onClose: () => void
  }
}) {
  const [quantities, setQuantities] = useState(() => Object.fromEntries(initialSelection.map(({ productId, qty }) => [productId, String(qty)])))
  const [error, setError] = useState('')
  const [reviewing, setReviewing] = useState(false)
  const quantityHintId = useId()
  const actionBar = useRef<HTMLDivElement>(null)
  const submitButton = useRef<HTMLButtonElement>(null)
  const joining = !!joinReview
  useEffect(() => {
    const bar = actionBar.current
    const main = bar?.closest('main')
    if (!bar || !main || !joining) return
    const observer = new ResizeObserver(() => {
      main.style.setProperty('--kabo-join-bar-height', `${bar.offsetHeight}px`)
    })
    observer.observe(bar)
    return () => {
      observer.disconnect()
      main.style.removeProperty('--kabo-join-bar-height')
    }
  }, [joining])
  const online = useOnline()
  const selected = (groupBuy.products ?? [])
    .filter((product) => Object.hasOwn(quantities, product.id))
    .map((product) => ({ product, qty: parseQuantity(quantities[product.id]) }))
  const price = selected.length > 0 && selected.every(({ qty }) => Number.isSafeInteger(qty))
    ? getParticipationPrice(selected, groupBuy)
    : undefined
  const valid = price !== undefined && Number.isSafeInteger(Math.round(price.contribution * 100))
  const projected = valid && previousContribution === undefined
    ? getGroupProgress(getProjectedGroupAmount(groupBuy.currentAmount, price.contribution), groupBuy.threshold)
    : undefined

  function setQuantity(id: string, quantity?: string) {
    onDraft?.()
    setQuantities((previous) => {
      const next = { ...previous }
      if (quantity === undefined) delete next[id]
      else next[id] = quantity
      return next
    })
    setError('')
  }

  function selection() {
    return selected.map(({ product, qty }) => ({ productId: product.id, qty }))
  }

  function save() {
    if (!valid) return
    if (onSave(selection())) {
      setReviewing(false)
    } else {
      setError('目前無法送出。請確認網路連線、拼單狀態、名額及商品數量。')
    }
  }

  return (
    <>
      <form className="product-picker" onSubmit={(event) => {
        event.preventDefault()
        if (!valid || unavailableReason) return
        onDraft?.()
        setError('')
        if (joinReview) joinReview.onRequest(selection())
        else setReviewing(true)
      }}>
        <h2>{onCancel ? '修改選購商品' : '選擇要購買的商品'}</h2>
        <ul className="product-list">
          {groupBuy.products?.map((product) => {
            const checked = Object.hasOwn(quantities, product.id)
            const quantity = checked ? parseQuantity(quantities[product.id]) : NaN
            const invalidQuantity = !Number.isSafeInteger(quantity)
            return (
              <li className="product-row product-picker__row" key={product.id} data-focused-product={product.id === focusedProductId || undefined} data-selected={checked}>
                <label className="product-picker__choice">
                  <input type="checkbox" aria-label={product.name} checked={checked}
                    onChange={(event) => setQuantity(product.id, event.target.checked ? '1' : undefined)} />
                  <Thumbnail product={product} groupId={groupBuy.id} />
                  <span className="product-row__name">
                    <strong>{product.name}</strong>
                    <PriceDisplay product={product} discount={groupBuy} />
                  </span>
                </label>
                <ProductSource product={product} onOpenSource={onOpenSource} />
                {checked && (
                  <div className="product-picker__quantity" role="group" aria-label={`${product.name} 數量調整`}>
                    <span aria-hidden="true">數量</span>
                    <div className="product-picker__quantity-controls">
                      <button type="button" className="button button--secondary" aria-label={`減少 ${product.name} 數量`}
                        disabled={invalidQuantity || quantity <= 1}
                        onClick={() => setQuantity(product.id, String(quantity - 1))}>−</button>
                      <input className="control" type="number" inputMode="numeric" min={1} step={1} required aria-label={`${product.name} 數量`}
                        aria-invalid={invalidQuantity} aria-describedby={invalidQuantity ? quantityHintId : undefined}
                        value={quantities[product.id]} onChange={(event) => setQuantity(product.id, event.target.value)} />
                      <button type="button" className="button button--secondary" aria-label={`增加 ${product.name} 數量`}
                        disabled={invalidQuantity || quantity >= Number.MAX_SAFE_INTEGER}
                        onClick={() => setQuantity(product.id, String(quantity + 1))}>＋</button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <div ref={actionBar} className={joining ? "product-picker__summary product-picker__summary--join" : "product-picker__summary"}>
          <div className="product-picker__estimate" aria-live="polite" aria-atomic="true">
            <div className="product-picker__total">
              <span>{joining && valid ? `已選 ${selected.reduce((sum, { qty }) => sum + qty, 0)} 件 · ` : ''}預計商品款</span>
              <strong>{!valid ? '—' : formatProductPrice(price.payable)}</strong>
            </div>
            {projected && (
              <p className="detail-small">
                加上你的品項，{projected.reached ? '預計達標' : `預計還差 ${formatProductPrice(projected.remaining)}`}
              </p>
            )}
          </div>
          {!valid && <p id={quantityHintId} className="detail-small">請至少選擇一項商品，並填寫有效的正整數數量。</p>}
          {unavailableReason && <p className="inline-notice" role="status">{unavailableReason}</p>}
          <div className="product-picker__buttons">
            {onCancel && <button type="button" className="button button--secondary" onClick={onCancel}>取消</button>}
            <button ref={submitButton} type="submit" className="button" disabled={!valid || !!unavailableReason}>{joining ? '加入拼單' : '檢視修改明細'}</button>
          </div>
        </div>
      </form>
      {(joinReview?.active ?? reviewing) && valid && <ParticipationReview groupBuy={groupBuy} items={selected}
        previousContribution={previousContribution} error={error} online={online} unavailableReason={unavailableReason}
        onCancel={() => {
          if (joinReview) {
            joinReview.onClose()
            requestAnimationFrame(() => submitButton.current?.focus())
          } else setReviewing(false)
        }} onConfirm={save} />}
    </>
  )
}
