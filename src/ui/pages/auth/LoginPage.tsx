import { useState } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { useGlobalStore } from '../../../core/store/globalStore'
import { FieldError } from '../../components/FormField'
import { useOnline } from '../../components/useFeedback'
import logoSvg from '../../../assets/logo.svg'

export default function LoginPage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { returnTo?: string } | null }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [failCount, setFailCount] = useState(0)
  const [error, setError] = useState('')

  const online = useOnline()
  const LOCKED = failCount >= 5

  function handleSubmit(e: React.FormEvent) {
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

    const { setRole } = useGlobalStore.getState()
    if (prefix === 'seller') {
      setRole('seller')
    } else if (prefix === 'buyer') {
      setRole('buyer-unjoined')
    } else {
      setRole('buyer-joined')
    }
    navigate(state?.returnTo ?? '/', { replace: true })
  }

  return (
    <div className="account-page">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}>
          <img src={logoSvg} alt="KABO" style={{ height: 40, width: 'auto' }} />
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 className="page-title">登入</h1>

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
