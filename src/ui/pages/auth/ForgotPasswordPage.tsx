import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email) { setError('請填寫電子郵件'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('電子郵件格式不正確'); return }
    setSent(true)
    // Fake: after showing anti-enumeration message, navigate to OTP
    setTimeout(() => {
      navigate('/otp', { state: { flow: 'forgot-password', email } })
    }, 2000)
  }

  return (
    <div className="account-page">
      <button
        onClick={() => navigate(-1)}
        style={{ alignSelf: 'flex-start', marginTop: 56, background: 'none', border: 'none', cursor: 'pointer', fontSize: 22, color: 'var(--kabo-color-text-primary)', padding: 0 }}
        aria-label="返回"
      >
        ←
      </button>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32, paddingBottom: 80 }}>
        <div>
          <h1 className="page-title">忘記密碼</h1>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>輸入你的電子郵件，我們將寄送驗證碼給你</p>
        </div>

        {sent ? (
          <div style={{ background: 'var(--kabo-color-brand-subtle)', borderRadius: 'var(--kabo-radius-control)', padding: '16px', textAlign: 'center' }}>
            <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--kabo-color-brand-primary)', margin: '0 0 6px' }}>驗證信已寄出</p>
            <p style={{ fontSize: 13, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>若此 Email 已註冊，你將收到驗證信。請查收後輸入驗證碼。</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="forgotpassword-email" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>電子郵件</label>
              <input
                id="forgotpassword-email"
              autoComplete="email"
              type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError('') }}
                placeholder="example@email.com"
                autoFocus
                style={{
                  height: 44, borderRadius: 'var(--kabo-radius-control)', border: '1px solid var(--kabo-color-border-subtle)',
                  padding: '0 12px', fontSize: 15, background: 'var(--kabo-color-bg-canvas)',
                  outline: 'none', color: 'var(--kabo-color-text-primary)',
                }}
              />
              {error && <p style={{ fontSize: 12, color: 'var(--kabo-color-status-danger)', margin: 0 }}>{error}</p>}
            </div>

            <button type="submit" style={{ height: 48, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-brand-primary)', color: 'var(--kabo-color-bg-surface)', fontSize: 16, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
              寄送驗證碼
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
