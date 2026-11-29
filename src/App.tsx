import { useEffect, useLayoutEffect, useRef } from 'react'
import { createHashRouter, isRouteErrorResponse, Link, Outlet, RouterProvider, useLocation, useRouteError } from 'react-router-dom'
import BottomTabBar from './ui/components/BottomTabBar'
import Navbar from './ui/components/Navbar'
import ChatPage from './ui/pages/ChatPage'
import ExplorePage from './ui/pages/ExplorePage'
import FavoritesPage from './ui/pages/FavoritesPage'
import MyGroupBuysPage from './ui/pages/MyGroupBuysPage'
import NotificationsPage from './ui/pages/NotificationsPage'
import OrganizerPublicPage from './ui/pages/OrganizerPublicPage'
import ProfilePage from './ui/pages/ProfilePage'
import LoginPage from './ui/pages/auth/LoginPage'
import RegisterPage from './ui/pages/auth/RegisterPage'
import OtpPage from './ui/pages/auth/OtpPage'
import SetDisplayNamePage from './ui/pages/auth/SetDisplayNamePage'
import ForgotPasswordPage from './ui/pages/auth/ForgotPasswordPage'
import ResetPasswordPage from './ui/pages/auth/ResetPasswordPage'
import GroupBuyDetailPage from './ui/pages/GroupBuyDetailPage'
import GroupBuyFormPage from './ui/pages/GroupBuyFormPage'
import SearchPage from './ui/pages/SearchPage'
import TermsPage from './ui/pages/TermsPage'
import PrivacyPage from './ui/pages/PrivacyPage'
import EmptyState from './ui/components/EmptyState'
import { OfflineBanner, Toast } from './ui/components/Feedback'
import { useGroupBuyStore } from './core/store/groupBuyStore'
import { useGlobalStore } from './core/store/globalStore'
import { useNotificationStore } from './core/store/notificationStore'

const AUTH_ROUTES = ['/login', '/register', '/otp', '/set-display-name', '/forgot-password', '/reset-password', '/terms', '/privacy']

function AppShell() {
  const { pathname } = useLocation()
  const mainRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const main = mainRef.current
    main?.scrollTo(0, 0)
    if (!main?.contains(document.activeElement)) main?.focus({ preventScroll: true })
  }, [pathname])
  const groupBuys = useGroupBuyStore((state) => state.groupBuys)
  useEffect(() => {
    const { closeExpired, checkDeadlineReminders } = useGroupBuyStore.getState()
    const activeDeadlines = groupBuys
      .filter((group) => group.status === '進行中')
      .map((group) => group.deadline.getTime())
    if (!activeDeadlines.length) return

    const nextDeadline = Math.min(...activeDeadlines)
    const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000
    const nextReminderAt = Math.min(...activeDeadlines.map((t) => t - REMINDER_WINDOW_MS))

    const timers: number[] = []

    function scheduleExpiry() {
      const delay = Math.min(Math.max(0, nextDeadline - Date.now()), 2_147_483_647)
      timers.push(window.setTimeout(() => {
        if (Date.now() < nextDeadline) scheduleExpiry()
        else closeExpired()
      }, delay))
    }

    function scheduleReminder() {
      const delay = Math.min(Math.max(0, nextReminderAt - Date.now()), 2_147_483_647)
      timers.push(window.setTimeout(() => {
        checkDeadlineReminders()
      }, delay))
    }

    scheduleExpiry()
    if (nextReminderAt > Date.now()) scheduleReminder()
    else checkDeadlineReminders()

    function onFocus() {
      closeExpired()
      checkDeadlineReminders()
    }
    window.addEventListener('focus', onFocus)
    return () => {
      timers.forEach((t) => window.clearTimeout(t))
      window.removeEventListener('focus', onFocus)
    }
  }, [groupBuys])
  const isAuth = AUTH_ROUTES.some((r) => pathname.startsWith(r))
  const userId = useGlobalStore((s) => s.currentUser.id)
  const unreadCount = useNotificationStore((s) => s.unreadCount(userId))

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault()
        mainRef.current?.focus()
      }}>跳至主要內容</a>
      {!isAuth && <Navbar notificationCount={unreadCount} />}
      {!isAuth && <BottomTabBar notificationCount={unreadCount} />}
      <main
        id="main-content"
        ref={mainRef}
        tabIndex={-1}
        className={isAuth ? 'app-main app-main--account' : 'app-main'}
        data-route={pathname.split('/')[1] || 'explore'}
      >
        <OfflineBanner />
        <Outlet />
      </main>
      <Toast />
    </>
  )
}

function NotFound() {
  return <div className="workspace-page"><EmptyState icon="search" title="找不到這個頁面">
    <Link className="button" to="/">返回探索</Link>
  </EmptyState></div>
}

function PageError() {
  const error = useRouteError()
  const unavailable = isRouteErrorResponse(error) && error.status === 503
  return <main className="workspace-page">
    <EmptyState icon="alert" title={unavailable ? '服務暫時無法使用' : '頁面載入發生錯誤'}
      description="你可以重試載入，或返回探索。">
      <div className="detail-controls">
        <button className="button" onClick={() => window.location.reload()}>重試載入</button>
        <Link className="button button--secondary" to="/">返回探索</Link>
      </div>
    </EmptyState>
  </main>
}

const router = createHashRouter([{
  element: <AppShell />,
  errorElement: <PageError />,
  children: [
    { path: "/", element: <ExplorePage /> },
    { path: "/my-group-buys", element: <MyGroupBuysPage /> },
    { path: "/chat", element: <ChatPage /> },
    { path: "/notifications", element: <NotificationsPage /> },
    { path: "/profile", element: <ProfilePage /> },
    { path: "/organizer/:id", element: <OrganizerPublicPage /> },
    { path: "/login", element: <LoginPage /> },
    { path: "/register", element: <RegisterPage /> },
    { path: "/otp", element: <OtpPage /> },
    { path: "/set-display-name", element: <SetDisplayNamePage /> },
    { path: "/forgot-password", element: <ForgotPasswordPage /> },
    { path: "/reset-password", element: <ResetPasswordPage /> },
    { path: "/group-buy/:id", element: <GroupBuyDetailPage /> },
    { path: "/create-group-buy", element: <GroupBuyFormPage /> },
    { path: "/search", element: <SearchPage /> },
    { path: "/favorites", element: <FavoritesPage /> },
    { path: "/terms", element: <TermsPage /> },
    { path: "/privacy", element: <PrivacyPage /> },
    { path: '*', element: <NotFound /> },
  ],
}])

export default function App() {
  return <RouterProvider router={router} />
}
