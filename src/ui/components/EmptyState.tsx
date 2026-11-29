import type { ReactNode } from 'react'
import Icon, { type IconName } from './Icon'

export default function EmptyState({ title, description, icon, children }: {
  title: string; description?: string; icon?: IconName; children?: ReactNode
}) {
  return (
    <div className="empty-state">
      {icon && <span className="empty-state__icon"><Icon name={icon} size={24} /></span>}
      <p>{title}</p>
      {description && <span>{description}</span>}
      {children}
    </div>
  )
}
