import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { useGlobalStore } from '../../../core/store/globalStore'
import { FieldError } from '../../components/FormField'
import { useOnline } from '../../components/useFeedback'
import logoSvg from '../../../assets/logo.svg'

type LoginScreen = 'email' | 'google-picker' | 'google-failed' | 'google-new' | 'google-conflict'

const TAKEN_NAMES = new Set(['王小明', 'ARMY_台灣', 'MY_Wendy', 'Carat_小希', 'Bunny_Hype', 'Dive_Yujin', 'Stay_小傑', 'Once_台灣', 'FEARNOT_小瑀', 'EXO-L_阿晴', '陳小花', '林大偉'])

function Logo() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}>
      <img src={logoSvg} alt="KABO" style={{ height: 40, width: 'auto' }} />
    </div>
  )
}

interface AuthContextBannerProps {
  intent?: 'join' | 'create'
  returnTo?: string
}

function AuthContextBanner({ intent, returnTo }: AuthContextBannerProps) {
  if (!intent) return null
  const message = intent === 'create'
    ? '登入後可繼續建立拼單。'
    : '登入後可繼續加入這筆拼單。已選商品與數量會保留。'
  const backLabel = intent === 'create' ? '返回建立入口' : '返回拼單'
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 16px', background: 'var(--kabo-color-bg-canvas)', borderRadius: 'var(--kabo-radius-control)', border: '1px solid var(--kabo-color-border-subtle)' }}>
      <p style={{ margin: 0, fontSize: 14, color: 'var(--kabo-color-text-secondary)' }}>{message}</p>
      {returnTo && (
        <Link
          to={returnTo}
          style={{ fontSize: 13, color: 'var(--kabo-color-brand-primary)', textDecoration: 'none', fontWeight: 600 }}
        >
          ← {backLabel}
        </Link>
      )}
    </div>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { returnTo?: string; intent?: 'join' | 'create' } | null }
  const returnTo = state?.returnTo
  const intent = state?.intent

  const [screen, setScreen] = useState<LoginScreen>('email')
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [screen])

  // Email login state
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [failCount, setFailCount] = useState(0)
  const [error, setError] = useState('')

  // Google new account state
  const [googleName, setGoogleName] = useState('林大偉')
  const [googleNameError, setGoogleNameError] = useState('')
  const [googleAgreed, setGoogleAgreed] = useState(false)
  const [googleAgreedError, setGoogleAgreedError] = useState('')

  // Google conflict state
  const [conflictPassword, setConflictPassword] = useState('')
  const [conflictError, setConflictError] = useState('')

  const online = useOnline()
  const LOCKED = failCount >= 5

  const { setRole, loginGoogle, linkGoogle } = useGlobalStore()

  function goAfterLogin() {
    navigate(returnTo ?? '/', { replace: true })
  }

  function handleEmailSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (LOCKED || !navigator.onLine) return

    if (!email || !password) {
      setError('請填寫電子郵件與密碼')
      return
    }

    const prefix = email.split('@')[0].toLowerCase()

    if (prefix !== 'seller' && prefix !== 'buyer' && prefix !== 'test') {
      const next = failCount + 1
      setFailCount(next)
      if (next >= 5) {
        setError('帳號已暫時鎖定，請稍後再試或點擊「忘記密碼」重設')
      } else {
        setError('電子郵件或密碼錯誤，請再試一次')
      }
      return
    }

    if (prefix === 'seller') {
      setRole('seller')
    } else if (prefix === 'buyer') {
      setRole('buyer-unjoined')
    } else {
      setRole('buyer-joined')
    }
    goAfterLogin()
  }

  function handleGoogleReturning() {
    setRole('buyer-unjoined')
    goAfterLogin()
  }

  function handleGoogleNewSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = googleName.trim()
    if (!trimmed || TAKEN_NAMES.has(trimmed)) {
      setGoogleNameError('請輸入可使用的顯示名稱。')
      return
    }
    if (trimmed.length > 30) {
      setGoogleNameError('顯示名稱不可超過 30 個字。')
      return
    }
    if (!googleAgreed) {
      setGoogleAgreedError('請同意服務條款與隱私政策才能繼續。')
      return
    }
    loginGoogle(trimmed, true)
    goAfterLogin()
  }

  function handleGoogleConflictSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (conflictPassword !== 'KaboDemo123') {
      setConflictError('密碼不正確，請再試一次。')
      return
    }
    setRole('buyer-unjoined')
    linkGoogle()
    goAfterLogin()
  }

  if (screen === 'google-picker') {
    return (
      <div className="account-page">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 24 }}>
          <Logo />
          <AuthContextBanner intent={intent} returnTo={returnTo} />
          <h1 ref={headingRef} tabIndex={-1} className="page-title">使用 Google 繼續</h1>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>選擇一個模擬帳號以展示登入結果。</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="button" onClick={handleGoogleReturning}>已連結的 Google 帳號</button>
            <button className="button button--secondary" onClick={() => setScreen('google-new')}>首次使用的 Google 帳號</button>
            <button className="button button--secondary" onClick={() => setScreen('google-conflict')}>Email 已有 KABO 帳號</button>
            <button className="text-button" style={{ marginTop: 4 }} onClick={() => setScreen('google-failed')}>模擬授權失敗</button>
          </div>
          <button className="text-button" onClick={() => setScreen('email')}>← 返回電子郵件登入</button>
        </div>
      </div>
    )
  }

  if (screen === 'google-failed') {
    return (
      <div className="account-page">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 24 }}>
          <Logo />
          <h1 ref={headingRef} tabIndex={-1} className="page-title">Google 登入暫時失敗</h1>
          <p className="inline-notice" role="alert" style={{ margin: 0 }}>
            已保留你原本的操作。你可以重試，或返回使用電子郵件登入。
          </p>
          <button className="button" onClick={() => setScreen('google-picker')}>重試 Google 登入</button>
          <button className="text-button" onClick={() => setScreen('email')}>← 返回電子郵件登入</button>
        </div>
      </div>
    )
  }

  if (screen === 'google-new') {
    const trimmed = googleName.trim()
    const nameStatus = !trimmed ? 'idle' : TAKEN_NAMES.has(trimmed) ? 'taken' : trimmed.length > 30 ? 'taken' : 'available'
    return (
      <div className="account-page">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 24 }}>
          <Logo />
          <div>
            <h1 ref={headingRef} tabIndex={-1} className="page-title">建立 KABO 帳號</h1>
            <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>請確認 Google 帶入的顯示名稱。</p>
          </div>
          <form onSubmit={handleGoogleNewSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="google-display-name" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>顯示名稱</label>
              <input
                id="google-display-name"
                className="control"
                type="text"
                value={googleName}
                maxLength={30}
                aria-invalid={nameStatus === 'taken'}
                aria-describedby="google-name-error"
                onChange={(e) => { setGoogleName(e.target.value); setGoogleNameError('') }}
                style={{ borderColor: nameStatus === 'taken' ? 'var(--kabo-color-status-danger)' : nameStatus === 'available' ? 'var(--kabo-color-status-success)' : undefined }}
              />
              <FieldError id="google-name-error">{googleNameError}</FieldError>
              <p style={{ fontSize: 11, color: 'var(--kabo-color-text-muted)', margin: 0 }}>「林大偉」是已使用的示範名稱，請改用其他名稱。</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={googleAgreed}
                  aria-invalid={!!googleAgreedError}
                  aria-describedby="google-agreed-error"
                  onChange={(e) => { setGoogleAgreed(e.target.checked); setGoogleAgreedError('') }}
                  style={{ marginTop: 3, accentColor: 'var(--kabo-color-brand-primary)', flexShrink: 0 }}
                />
                <span style={{ fontSize: 13, color: 'var(--kabo-color-text-secondary)', lineHeight: '1.5' }}>
                  我已閱讀並同意{' '}
                  <Link to="/terms" style={{ color: 'var(--kabo-color-brand-primary)', textDecoration: 'none', fontWeight: 600 }}>服務條款</Link>
                  {' '}與{' '}
                  <Link to="/privacy" style={{ color: 'var(--kabo-color-brand-primary)', textDecoration: 'none', fontWeight: 600 }}>隱私政策</Link>
                </span>
              </label>
              <FieldError id="google-agreed-error">{googleAgreedError}</FieldError>
            </div>
            <button type="submit" className="button" disabled={!online}>完成註冊</button>
          </form>
          <button className="text-button" onClick={() => setScreen('email')}>← 返回電子郵件登入</button>
        </div>
      </div>
    )
  }

  if (screen === 'google-conflict') {
    return (
      <div className="account-page">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 24 }}>
          <Logo />
          <div>
            <h1 ref={headingRef} tabIndex={-1} className="page-title">這個電子郵件已有 KABO 帳號</h1>
            <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>
              連結後，你可以用 Google 登入原帳號，並繼續使用既有拼單紀錄。
            </p>
          </div>
          <form onSubmit={handleGoogleConflictSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="conflict-password" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>原帳號密碼</label>
              <input
                id="conflict-password"
                className="control"
                type="password"
                autoComplete="current-password"
                value={conflictPassword}
                aria-invalid={!!conflictError}
                aria-describedby="conflict-pw-error"
                onChange={(e) => { setConflictPassword(e.target.value); setConflictError('') }}
              />
              <FieldError id="conflict-pw-error">{conflictError}</FieldError>
              <p style={{ fontSize: 11, color: 'var(--kabo-color-text-muted)', margin: 0 }}>示範密碼為 KaboDemo123</p>
            </div>
            <button type="submit" className="button" disabled={!online}>驗證並連結 Google</button>
          </form>
          <button className="text-button" onClick={() => setScreen('email')}>改用電子郵件登入</button>
        </div>
      </div>
    )
  }

  // Default: email login screen
  return (
    <div className="account-page">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
        <Logo />
        <AuthContextBanner intent={intent} returnTo={returnTo} />

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setScreen('google-picker')}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            使用 Google 繼續
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ flex: 1, height: 1, background: 'var(--kabo-color-border-subtle)' }} />
            <span style={{ fontSize: 12, color: 'var(--kabo-color-text-muted)' }}>或使用電子郵件登入</span>
            <div style={{ flex: 1, height: 1, background: 'var(--kabo-color-border-subtle)' }} />
          </div>
        </div>

        <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 ref={headingRef} tabIndex={-1} className="page-title">登入</h1>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="login-email" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>電子郵件</label>
            <input
              id="login-email" className="control" aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined}
              autoComplete="email"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError('') }}
              placeholder="example@email.com"
              disabled={LOCKED}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="login-password" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>密碼</label>
            <input
              id="login-password" className="control" aria-invalid={!!error} aria-describedby={error ? 'login-error' : undefined}
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError('') }}
              placeholder="請輸入密碼"
              disabled={LOCKED}
            />
          </div>

          <FieldError id="login-error">{error}</FieldError>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Link to="/forgot-password" style={{ fontSize: 13, color: 'var(--kabo-color-brand-primary)', textDecoration: 'none' }}>
              忘記密碼？
            </Link>
          </div>

          <button
            type="submit"
            disabled={LOCKED || !online}
            className="button"
          >
            登入
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 14, color: 'var(--kabo-color-text-secondary)' }}>
          還沒有帳號？{' '}
          <Link to="/register" state={state} style={{ color: 'var(--kabo-color-brand-primary)', fontWeight: 600, textDecoration: 'none' }}>
            立即註冊
          </Link>
        </p>
      </div>
    </div>
  )
}
