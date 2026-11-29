import { useState } from 'react'
import { useLocation, useNavigate, Link } from 'react-router-dom'
import { FieldError } from '../../components/FormField'
import { useOnline } from '../../components/useFeedback'
import logoSvg from '../../../assets/logo.svg'

const PW_RULES = [
  { key: 'len',   label: '至少 8 個字元', test: (pw: string) => pw.length >= 8 },
  { key: 'upper', label: '包含大寫字母',   test: (pw: string) => /[A-Z]/.test(pw) },
  { key: 'lower', label: '包含小寫字母',   test: (pw: string) => /[a-z]/.test(pw) },
  { key: 'digit', label: '包含數字',       test: (pw: string) => /[0-9]/.test(pw) },
]

function getPasswordStrength(pw: string): { level: number; label: string; color: string } {
  if (pw.length === 0) return { level: 0, label: '', color: 'var(--kabo-color-border-subtle)' }
  const passed = PW_RULES.filter((r) => r.test(pw)).length
  if (passed <= 1) return { level: 1, label: '弱', color: 'var(--kabo-color-status-danger)' }
  if (passed === 2) return { level: 2, label: '普通', color: 'var(--kabo-color-status-warning)' }
  if (passed === 3) return { level: 3, label: '強', color: 'var(--kabo-color-status-warning)' }
  return { level: 4, label: '非常強', color: 'var(--kabo-color-status-success)' }
}

export default function RegisterPage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { returnTo?: string } | null }
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [agreed, setAgreed] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const strength = getPasswordStrength(password)
  const online = useOnline()

  function validate() {
    const e: Record<string, string> = {}
    if (!email) e.email = '請填寫電子郵件'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = '電子郵件格式不正確'
    if (!password) e.password = '請填寫密碼'
    else if (!PW_RULES.every((r) => r.test(password))) e.password = '密碼需至少 8 字元，包含大寫、小寫字母與數字'
    if (!e.password && password !== confirm) e.confirm = '兩次密碼不一致'
    if (!agreed) e.agreed = '請同意服務條款與隱私政策才能繼續'
    return e
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!navigator.onLine) return
    const errs = validate()
    if (Object.keys(errs).length > 0) { setErrors(errs); return }
    // Proceed to fake OTP
    navigate('/otp', { state: { flow: 'register', email, returnTo: state?.returnTo } })
  }

  return (
    <div className="account-page">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}>
          <img src={logoSvg} alt="KABO" style={{ height: 40, width: 'auto' }} />
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h1 className="page-title">建立帳號</h1>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="register-email" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>電子郵件</label>
            <input
              id="register-email" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'register-email-error' : undefined}
              autoComplete="email"
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setErrors((p) => ({ ...p, email: '' })) }}
              placeholder="example@email.com"
              className="control"
            />
            <FieldError id="register-email-error">{errors.email}</FieldError>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="register-password" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>密碼</label>
            <input
              id="register-password" aria-invalid={!!errors.password} aria-describedby={errors.password ? 'register-password-error' : undefined}
              autoComplete="new-password"
              type="password"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setErrors((p) => ({ ...p, password: '' })) }}
              placeholder="至少 8 個字元"
              className="control"
            />
            {password.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                  {[1, 2, 3, 4].map((n) => (
                    <div key={n} style={{
                      flex: 1, height: 4, borderRadius: 2,
                      background: n <= strength.level ? strength.color : 'var(--kabo-color-border-subtle)',
                      transition: 'background 0.2s',
                    }} />
                  ))}
                  <span style={{ fontSize: 11, color: strength.color, minWidth: 32 }}>{strength.label}</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                  {PW_RULES.map((r) => {
                    const ok = r.test(password)
                    return (
                      <span key={r.key} style={{ fontSize: 11, color: ok ? 'var(--kabo-color-status-success)' : 'var(--kabo-color-text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <span>{ok ? '✓' : '○'}</span>{r.label}
                      </span>
                    )
                  })}
                </div>
              </div>
            )}
            <FieldError id="register-password-error">{errors.password}</FieldError>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="register-confirm" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>確認密碼</label>
            <input
              type="password"
              id="register-confirm" aria-invalid={!!errors.confirm} aria-describedby={errors.confirm ? 'register-confirm-error' : undefined}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setErrors((p) => ({ ...p, confirm: '' })) }}
              placeholder="再輸入一次密碼"
              className="control"
            />
            <FieldError id="register-confirm-error">{errors.confirm}</FieldError>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, cursor: 'pointer' }}>
              <input
                type="checkbox"
                aria-invalid={!!errors.agreed}
                aria-describedby={errors.agreed ? 'register-agree-error' : undefined}
                checked={agreed}
                onChange={(e) => { setAgreed(e.target.checked); setErrors((p) => ({ ...p, agreed: '' })) }}
                style={{ marginTop: 3, accentColor: 'var(--kabo-color-brand-primary)', flexShrink: 0 }}
              />
              <span style={{ fontSize: 13, color: 'var(--kabo-color-text-secondary)', lineHeight: '1.5' }}>
                我已閱讀並同意{' '}
                <Link to="/terms" style={{ color: 'var(--kabo-color-brand-primary)', textDecoration: 'none', fontWeight: 600 }}>服務條款</Link>
                {' '}與{' '}
                <Link to="/privacy" style={{ color: 'var(--kabo-color-brand-primary)', textDecoration: 'none', fontWeight: 600 }}>隱私政策</Link>
              </span>
            </label>
            <FieldError id="register-agree-error">{errors.agreed}</FieldError>
          </div>

          <button type="submit" className="button" disabled={!online}>繼續</button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 14, color: 'var(--kabo-color-text-secondary)' }}>
          已有帳號？{' '}
          <Link to="/login" state={state} style={{ color: 'var(--kabo-color-brand-primary)', fontWeight: 600, textDecoration: 'none' }}>
            登入
          </Link>
        </p>
      </div>
    </div>
  )
}

