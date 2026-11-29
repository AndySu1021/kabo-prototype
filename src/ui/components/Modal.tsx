import { useLayoutEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  children: ReactNode
  onCancel: () => void
  sheet?: boolean
}

export default function Modal({ title, children, onCancel, sheet = false }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const previousFocus = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true })
      }
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={sheet ? 'modal modal--sheet' : 'modal'}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onCancel()
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
        )].filter((control) => control.tabIndex >= 0 && control.getClientRects().length > 0)
        const first = controls[0]
        const last = controls.at(-1)
        const active = document.activeElement
        if ((event.shiftKey && active === first) || (!event.shiftKey && active === last)) {
          event.preventDefault()
          const next = event.shiftKey ? last : first
          next?.focus()
        }
      }}
      onClick={(event) => {
        if (sheet && event.target === event.currentTarget) {
          const { left, top, right, bottom } = event.currentTarget.getBoundingClientRect()
          if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onCancel()
        }
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
