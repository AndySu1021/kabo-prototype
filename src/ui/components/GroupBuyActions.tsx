import { useId, useRef, useState } from 'react'
import { useHref } from 'react-router-dom'
import type { GroupBuy } from '../../core/mock/groupBuys'
import { useFavoritesStore } from '../../core/store/favoritesStore'
import { getGoalName, getGroupProgress } from '../../core/utils/groupBuyPresentation'
import { formatProductPrice } from '../../core/utils/productPrice'
import { formatDeadline } from '../../core/utils/time'
import Icon from './Icon'
import Modal from './Modal'

export default function GroupBuyActions({ groupBuy }: { groupBuy: GroupBuy }) {
  const { id, title, currentAmount, threshold, deadline } = groupBuy
  const saved = useFavoritesStore((s) => s.ids.includes(id))
  const toggle = useFavoritesStore((s) => s.toggle)
  const href = useHref(`/group-buy/${id}`)
  const linkInput = useRef<HTMLInputElement>(null)
  const invitationId = useId()
  const invitationInput = useRef<HTMLTextAreaElement>(null)
  const [sharing, setSharing] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')
  const shareUrl = new URL(href, window.location.href).href
  const goal = getGoalName(groupBuy)
  const { reached, remaining } = getGroupProgress(currentAmount, threshold)
  const invitation = [
    `一起拼單｜${title}`,
    goal ? `滿額禮：${goal}（歸發起人）` : undefined,
    `滿額門檻：${formatProductPrice(threshold)} · ${reached ? '已達標' : '還差 ' + formatProductPrice(remaining)}`,
    `截止時間：${formatDeadline(deadline)}`,
    shareUrl,
  ].filter(Boolean).join('\n')

  async function copy(kind: 'link' | 'invitation') {
    const isLink = kind === 'link'
    try {
      await navigator.clipboard.writeText(isLink ? shareUrl : invitation)
      setCopyStatus(isLink ? '已複製拼單連結' : '已複製邀請文字')
    } catch {
      const input = isLink ? linkInput.current : invitationInput.current
      input?.focus()
      input?.select()
      setCopyStatus(isLink ? '請手動複製已選取的連結' : '請手動複製已選取的邀請文字')
    }
  }

  return (
    <div className="group-actions">
      <button type="button" className="icon-button group-actions__button" aria-label={`收藏 ${title}`} aria-pressed={saved} onClick={() => toggle(id)}>
        <Icon name="bookmark" filled={saved} />
      </button>
      <button type="button" className="icon-button group-actions__button" aria-label={`分享 ${title}`} onClick={() => { setSharing(true); setCopyStatus('') }}>
        <Icon name="share" />
      </button>
      {sharing && (
        <Modal title="分享拼單" sheet onCancel={() => setSharing(false)}>
          <p className="modal-description">{title}</p>
          <label className="share-field">拼單連結
            <input ref={linkInput} className="control" type="url" readOnly value={shareUrl} />
          </label>
          <div className="share-field">
            <label htmlFor={invitationId}>邀請文字</label>
            <textarea id={invitationId} ref={invitationInput} className="control" readOnly rows={5} value={invitation} />
          </div>
          <p className="share-status" role="status">{copyStatus}</p>
          <div className="detail-controls">
            <a className="button button--secondary" target="_blank" rel="noopener noreferrer"
              href={'https://social-plugins.line.me/lineit/share?' + new URLSearchParams({ url: shareUrl })}>分享到 LINE</a>
            <a className="button button--secondary" target="_blank" rel="noopener noreferrer"
              href={'https://twitter.com/intent/tweet?' + new URLSearchParams({ url: shareUrl, text: title })}>分享到 X</a>
          </div>
          <div className="modal-actions">
            <button type="button" className="button button--secondary" onClick={() => setSharing(false)}>關閉</button>
            <button type="button" className="button button--secondary" onClick={() => void copy('link')}>複製連結</button>
            <button type="button" className="button" onClick={() => void copy('invitation')}>複製邀請文字</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
