import { Link, NavLink } from 'react-router-dom'
import logoSvg from '../../assets/logo.svg'
import Icon from './Icon'

export default function Navbar({ notificationCount = 0 }: { notificationCount?: number }) {
  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link to="/" className="brand-link" aria-label="KABO 首頁">
          <img src={logoSvg} alt="KABO" width="96" height="22" />
        </Link>
        <div className="nav-actions">
          <NavLink to="/search" className="nav-search" aria-label="搜尋"><Icon name="search" /><span>搜尋商品</span></NavLink>
          <NavLink to="/favorites" className="nav-search" aria-label="收藏"><Icon name="bookmark" /><span>收藏</span></NavLink>
          <NavLink to="/notifications" className="nav-search nav-mobile-notifications" aria-label={notificationCount ? `通知，${notificationCount} 則未讀` : '通知'}>
            <Icon name="bell" />
            {notificationCount > 0 && <span className="nav-count" aria-hidden="true">{notificationCount > 99 ? '99+' : notificationCount}</span>}
          </NavLink>
        </div>
      </div>
    </header>
  )
}
