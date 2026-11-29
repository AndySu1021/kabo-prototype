import type { GroupBuy, GroupBuyProduct } from '../../core/mock/groupBuys'
import { getGroupProgress, getProjectedGroupAmount } from '../../core/utils/groupBuyPresentation'
import { formatProductPrice, getParticipationPrice, getProductOffer } from '../../core/utils/productPrice'
import GroupBuyProgress from './GroupBuyProgress'
import Icon from './Icon'
import Modal from './Modal'

export default function ParticipationReview({ groupBuy, items, previousContribution, error, online, unavailableReason, onCancel, onConfirm }: {
  groupBuy: GroupBuy
  items: { product: GroupBuyProduct; qty: number }[]
  previousContribution?: number
  error?: string
  online: boolean
  unavailableReason?: string
  onCancel: () => void
  onConfirm: () => void
}) {
  const { contribution, payable, savings } = getParticipationPrice(items, groupBuy)
  const editing = previousContribution !== undefined
  const projected = getProjectedGroupAmount(groupBuy.currentAmount, contribution, previousContribution)
  const current = getGroupProgress(groupBuy.currentAmount, groupBuy.threshold)
  const next = getGroupProgress(projected, groupBuy.threshold)

  return (
    <Modal title={editing ? '確認修改品項' : '確認參與拼單'} sheet onCancel={onCancel}>
      <div className="participation-review">
        <p className="participation-review__title">{groupBuy.title}</p>
        <ul className="participation-review__items">
          {items.map(({ product, qty }) => (
            <li key={product.id}><span>{product.name} <small>× {qty}</small></span>
              <span>原價 {formatProductPrice(product.originalPrice)}／件<br />折後估價 {getProductOffer(product, groupBuy).value}／件</span>
            </li>
          ))}
        </ul>
        <dl className="price-breakdown">
          <div><dt>商品原價小計</dt><dd>{formatProductPrice(contribution)}</dd></div>
          <div><dt>預計優惠</dt><dd>{formatProductPrice(savings)}</dd></div>
          <div className="price-breakdown__payable"><dt>預計商品款</dt>
            <dd>{formatProductPrice(payable)}</dd>
          </div>
        </dl>
        <div className="participation-review__progress">
          <div><span>本次原價貢獻</span><strong>{formatProductPrice(contribution)}</strong></div>
          <GroupBuyProgress amount={projected} target={groupBuy.threshold} projection />
          {!current.reached && next.reached && <p className="participation-review__success"><Icon name="check" size={18} />本次參與預計可使拼單達標</p>}
        </div>
        <p className="participation-review__note">{editing ? '儲存後將更新品項與原價貢獻。付款、運費及交貨由雙方自行協商。' : '確認後即加入拼單，付款、運費及交貨由雙方自行協商。'}</p>
        {error && <p className="field-error" role="alert">{error}</p>}
        {!online && <p className="inline-notice" role="status">連線恢復後即可確認，已保留你的選購內容。</p>}
        {unavailableReason && <p className="inline-notice" role="status">{unavailableReason}</p>}
      </div>
      <div className="modal-actions participation-review__actions">
        <button type="button" className="button button--secondary" onClick={onCancel} autoFocus>返回修改</button>
        <button type="button" className="button" onClick={onConfirm} disabled={!online || !!unavailableReason}>{editing ? '儲存品項' : '確認加入'}</button>
      </div>
    </Modal>
  )
}
