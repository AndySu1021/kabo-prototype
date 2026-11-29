import { Link } from 'react-router-dom'
import { formatProductPrice } from '../../core/utils/productPrice'
import Modal from './Modal'

export default function JoinSuccessDialog({ title, quantity, payable, chatLink, onClose }: {
  title: string
  quantity: number
  payable: number
  chatLink?: string
  onClose: () => void
}) {
  return <Modal title="成功加入拼單" sheet onCancel={onClose}>
    <p className="participation-review__title">{title}</p>
    <dl className="price-breakdown">
      <div><dt>本次選購</dt><dd>{quantity} 件</dd></div>
      <div><dt>預計商品款</dt><dd>{formatProductPrice(payable)}</dd></div>
    </dl>
    <p className="modal-description">{chatLink ? '請聯繫發起人確認付款、運費及交貨方式。' : '你可以在拼單詳情查看自己的選購紀錄。'}</p>
    <div className="modal-actions">
      <button type="button" className={chatLink ? 'button button--secondary' : 'button'} onClick={onClose} autoFocus>返回拼單詳情</button>
      {chatLink && <Link className="button" to={chatLink}>聯繫發起人</Link>}
    </div>
  </Modal>
}
