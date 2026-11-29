import { NavLink } from 'react-router-dom'
import Icon, { type IconName } from './Icon'

const tabs: { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: '探索', icon: 'compass' },
  { to: '/my-group-buys', label: '我的拼單', icon: 'bag' },
  { to: '/chat', label: '聊天', icon: 'chat' },
  { to: '/notifications', label: '通知', icon: 'bell' },
  { to: '/profile', label: '個人', icon: 'user' },
]

export default function BottomTabBar({ notificationCount = 0 }: { notificationCount?: number }) {
  return (
    <nav className="primary-nav" aria-label="主導覽">
      {tabs.map((tab) => (
        <NavLink key={tab.to} to={tab.to} end={tab.to === '/'} className="primary-nav__link">
          <Icon name={tab.icon} />
          <span>{tab.label}</span>
          {tab.to === '/notifications' && notificationCount > 0 && (
            <span className="nav-count" aria-label={`${notificationCount} 則未讀通知`}>{notificationCount > 99 ? '99+' : notificationCount}</span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
