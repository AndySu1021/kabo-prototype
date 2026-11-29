import { useRef, useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'

interface OtpState {
  flow: 'register' | 'forgot-password'
  email: string
  returnTo?: string
}

export default function OtpPage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: OtpState | null }
  const flow = state?.flow ?? 'register'
  const email = state?.email ?? ''

  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [error, setError] = useState('')
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  function handleChange(i: number, val: string) {
    if (!/^\d*$/.test(val)) return
    const next = [...digits]
    next[i] = val.slice(-1)
    setDigits(next)
    setError('')
    if (val && i < 5) inputs.current[i + 1]?.focus()
  }

  function handleKeyDown(i: number, e: React.KeyboardEvent) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) {
      inputs.current[i - 1]?.focus()
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const code = digits.join('')
    if (code.length < 6) { setError('請輸入完整 6 位數驗證碼'); return }
    // Fake OTP: any 6 digits pass
    if (flow === 'register') {
      navigate('/set-display-name', { state: { email, returnTo: state?.returnTo } })
    } else {
      navigate('/reset-password', { state: { email } })
    }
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
          <h1 className="page-title">輸入驗證碼</h1>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>
            驗證碼已寄送至 <strong style={{ color: 'var(--kabo-color-text-primary)' }}>{email}</strong>
          </p>
          <p style={{ fontSize: 12, color: 'var(--kabo-color-text-secondary)', margin: '8px 0 0' }}>（此為 prototype：輸入任意 6 位數即可通過）</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div className="otp-grid">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => { inputs.current[i] = el }}
                type="text"
                inputMode="numeric"
                aria-label={`驗證碼第 ${i + 1} 位`}
                value={d}
                onChange={(e) => handleChange(i, e.target.value)}
                onKeyDown={(e) => handleKeyDown(i, e)}
                maxLength={1}
                style={{
                  width: "100%", height: 52, textAlign: 'center', fontSize: 22, fontWeight: 700,
                  borderRadius: 'var(--kabo-radius-control)', border: d ? '2px solid var(--kabo-color-brand-primary)' : '1px solid var(--kabo-color-border-subtle)',
                  background: 'var(--kabo-color-bg-canvas)', outline: 'none', color: 'var(--kabo-color-text-primary)',
                }}
              />
            ))}
          </div>

          {error && <p role="alert" style={{ fontSize: 13, color: 'var(--kabo-color-status-danger)', margin: 0, textAlign: 'center' }}>{error}</p>}

          <button type="submit" style={{ height: 48, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-brand-primary)', color: 'var(--kabo-color-bg-surface)', fontSize: 16, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
            驗證
          </button>
        </form>

        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--kabo-color-text-secondary)' }}>
          沒有收到驗證碼？{' '}
          <button
            onClick={() => {}}
            style={{ color: 'var(--kabo-color-brand-primary)', background: 'none', border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, padding: 0 }}
          >
            重新寄送
          </button>
        </p>
      </div>
    </div>
  )
}
