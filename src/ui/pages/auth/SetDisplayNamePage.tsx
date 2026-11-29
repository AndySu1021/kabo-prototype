import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useGlobalStore } from '../../../core/store/globalStore'

// Mock set of taken names for prototype uniqueness check
const TAKEN_NAMES = new Set(['王小明', 'ARMY_台灣', 'MY_Wendy', 'Carat_小希', 'Bunny_Hype', 'Dive_Yujin', 'Stay_小傑', 'Once_台灣', 'FEARNOT_小瑀', 'EXO-L_阿晴', '陳小花', '林大偉'])

export default function SetDisplayNamePage() {
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { email: string; returnTo?: string } | null }
  const email = state?.email ?? ''
  const { login } = useGlobalStore()
  const defaultName = email ? email.split('@')[0] : ''
  const [name, setName] = useState(defaultName)
  const nameStatus = !name.trim() ? 'idle' : TAKEN_NAMES.has(name.trim()) ? 'taken' : 'available'
  const [error, setError] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) { setError('請填寫顯示名稱'); return }
    if (trimmed.length > 30) { setError('顯示名稱不可超過 30 個字'); return }
    if (TAKEN_NAMES.has(trimmed)) { setError('此名稱已被使用，請換一個'); return }
    login(trimmed, false)
    if (state?.returnTo) navigate(state.returnTo, { replace: true })
    else navigate('/', { state: { showPhonePrompt: true } })
  }

  return (
    <div className="account-page">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 32, paddingBottom: 80 }}>
        <div>
          <h1 className="page-title">設定顯示名稱</h1>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>其他使用者將以此名稱認識你</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="display-name" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>顯示名稱</label>
            <input
              id="display-name"
              type="text"
              value={name}
              onChange={(e) => { setName(e.target.value); setError('') }}
              placeholder="例：王小明"
              maxLength={30}
              autoFocus
              style={{
                height: 44, borderRadius: 'var(--kabo-radius-control)',
                border: `1px solid ${nameStatus === 'taken' ? 'var(--kabo-color-status-danger)' : nameStatus === 'available' ? 'var(--kabo-color-status-success)' : 'var(--kabo-color-border-subtle)'}`,
                padding: '0 12px', fontSize: 15, background: 'var(--kabo-color-bg-canvas)',
                outline: 'none', color: 'var(--kabo-color-text-primary)',
              }}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {nameStatus === 'taken' && (
                <p style={{ fontSize: 12, color: 'var(--kabo-color-status-danger)', margin: 0 }}>
                  此名稱已被使用，試試 <strong>{name.trim()}_2</strong>
                </p>
              )}
              {nameStatus === 'available' && (
                <p style={{ fontSize: 12, color: 'var(--kabo-color-status-success)', margin: 0 }}>✓ 此名稱可以使用</p>
              )}
              {nameStatus === 'idle' && <span />}
              <p style={{ fontSize: 12, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>{name.length}/30</p>
            </div>
            {error && <p style={{ fontSize: 12, color: 'var(--kabo-color-status-danger)', margin: 0 }}>{error}</p>}
          </div>

          {email && (
            <p style={{ fontSize: 13, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>
              帳號：<span style={{ color: 'var(--kabo-color-text-primary)' }}>{email}</span>
            </p>
          )}

          <button
            type="submit"
            style={{ height: 48, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-brand-primary)', color: 'var(--kabo-color-bg-surface)', fontSize: 16, fontWeight: 700, border: 'none', cursor: 'pointer' }}
          >
            完成註冊
          </button>
        </form>
      </div>
    </div>
  )
}
