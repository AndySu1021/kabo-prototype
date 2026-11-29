import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) { setError('密碼至少需要 8 個字元'); return }
    if (!/[A-Z]/.test(password)) { setError('密碼需包含至少一個大寫字母'); return }
    if (!/[a-z]/.test(password)) { setError('密碼需包含至少一個小寫字母'); return }
    if (!/[0-9]/.test(password)) { setError('密碼需包含至少一個數字'); return }
    if (password !== confirm) { setError('兩次密碼不一致'); return }
    setDone(true)
    setTimeout(() => navigate('/login'), 1500)
  }

  return (
    <div className="account-page">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32, paddingBottom: 80 }}>
        <div>
          <h1 className="page-title">重設密碼</h1>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>請設定新密碼</p>
        </div>

        {done ? (
          <div style={{ textAlign: 'center', color: 'var(--kabo-color-brand-primary)', fontSize: 15, fontWeight: 600 }}>
            密碼已重設！正在返回登入頁⋯
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>新密碼</label>
              <input
                type="password"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setError('') }}
                placeholder="至少 8 個字元"
                autoFocus
                style={{ height: 44, borderRadius: 'var(--kabo-radius-control)', border: '1px solid var(--kabo-color-border-subtle)', padding: '0 12px', fontSize: 15, background: 'var(--kabo-color-bg-canvas)', outline: 'none', color: 'var(--kabo-color-text-primary)' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>確認新密碼</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => { setConfirm(e.target.value); setError('') }}
                placeholder="再輸入一次"
                style={{ height: 44, borderRadius: 'var(--kabo-radius-control)', border: '1px solid var(--kabo-color-border-subtle)', padding: '0 12px', fontSize: 15, background: 'var(--kabo-color-bg-canvas)', outline: 'none', color: 'var(--kabo-color-text-primary)' }}
              />
            </div>

            {error && <p style={{ fontSize: 13, color: 'var(--kabo-color-status-danger)', margin: 0 }}>{error}</p>}

            <button type="submit" style={{ height: 48, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-brand-primary)', color: 'var(--kabo-color-bg-surface)', fontSize: 16, fontWeight: 700, border: 'none', cursor: 'pointer' }}>
              確認重設
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
