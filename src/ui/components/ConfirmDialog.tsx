import type { ReactNode } from 'react'
import Modal from './Modal'

interface Props {
  title: string
  message?: string
  confirmLabel: string
  cancelLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}

export default function ConfirmDialog({ title, message, confirmLabel, cancelLabel, danger, onConfirm, onCancel, children }: Props) {
  return (
    <Modal title={title} onCancel={onCancel}>
      {message && <p className="modal-description">{message}</p>}
      {children}
      <div className="modal-actions">
        <button type="button" className="button button--secondary" onClick={onCancel} autoFocus>{cancelLabel}</button>
        <button type="button" className={danger ? 'button button--danger' : 'button'} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  )
}
