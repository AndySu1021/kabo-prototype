import { useToast } from '../components/useFeedback'
import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGlobalStore } from '../../core/store/globalStore'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useNotificationStore } from '../../core/store/notificationStore'
import { hashBgColor, PRESET_ANIMALS } from '../../core/utils/avatar'
import EmptyState from '../components/EmptyState'
import { FieldError } from '../components/FormField'
import Icon, { type IconName } from '../components/Icon'
import { useOnline } from '../components/useFeedback'

// ── Settings screens ───────────────────────────────────────────
const TAKEN_NAMES = new Set(['王小明', '陳小花', '林大偉', '李美美', 'kabo_admin'])

function EditProfileScreen({ currentName, currentAvatar, onSave, onBack }: {
  currentName: string
  currentAvatar: string
  onSave: (name: string, avatar: string) => void
  onBack: () => void
}) {
  const [name, setName] = useState(currentName)
  const [avatar, setAvatar] = useState(currentAvatar)

  const trimmed = name.trim()
  const isUnchanged = trimmed === currentName
  const nameStatus = isUnchanged || !trimmed ? 'idle' : TAKEN_NAMES.has(trimmed) ? 'taken' : 'available'
  const lengthInvalid = trimmed.length === 0 || trimmed.length > 30
  const invalid = lengthInvalid || nameStatus === 'taken'

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0 }}>
        <button className="icon-button" onClick={onBack} aria-label="返回個人頁"><Icon name="arrowLeft" /></button>
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)' }}>編輯個人資料</span>
      </div>
      <div style={{ flex: 1, padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto' }}>
        {/* Current avatar preview */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: hashBgColor(name || currentName), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: avatar ? 36 : 28, color: 'var(--kabo-color-bg-surface)', fontWeight: 700 }}>
            {avatar || (name.charAt(0) || currentName.charAt(0) || '?')}
          </div>
          <p style={{ fontSize: 12, color: 'var(--kabo-color-text-muted)', margin: 0 }}>預覽</p>
        </div>

        {/* Animal preset grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)', margin: 0 }}>選擇頭像圖案（選填）</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 8 }}>
            <button
              onClick={() => setAvatar('')}
              style={{
                height: 44, borderRadius: 'var(--kabo-radius-control)', fontSize: 13,
                border: `2px solid ${!avatar ? 'var(--kabo-color-brand-primary)' : 'var(--kabo-color-border-subtle)'}`,
                background: !avatar ? 'var(--kabo-color-brand-subtle)' : 'var(--kabo-color-bg-canvas)',
                cursor: 'pointer', color: !avatar ? 'var(--kabo-color-brand-primary)' : 'var(--kabo-color-text-secondary)', fontWeight: !avatar ? 700 : 400,
              }}
            >
              文字
            </button>
            {PRESET_ANIMALS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => setAvatar(emoji)}
                style={{
                  height: 44, borderRadius: 'var(--kabo-radius-control)', fontSize: 22,
                  border: `2px solid ${avatar === emoji ? 'var(--kabo-color-brand-primary)' : 'var(--kabo-color-border-subtle)'}`,
                  background: avatar === emoji ? 'var(--kabo-color-brand-subtle)' : 'var(--kabo-color-bg-canvas)',
                  cursor: 'pointer',
                }}
              >
                {emoji}
              </button>
            ))}
          </div>
          <p style={{ fontSize: 11, color: 'var(--kabo-color-text-muted)', margin: 0 }}>不選則預設顯示名稱首字</p>
        </div>

        {/* Name field */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="profile-display-name" style={{ fontSize: 13, color: 'var(--kabo-color-text-secondary)', fontWeight: 500 }}>顯示名稱</label>
          <input
            id="profile-display-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={30}
            placeholder="顯示名稱"
            style={{
              height: 48, borderRadius: 'var(--kabo-radius-control)', padding: '0 14px', fontSize: 15, background: 'var(--kabo-color-bg-canvas)', outline: 'none', width: '100%', boxSizing: 'border-box',
              border: `1px solid ${nameStatus === 'available' ? 'var(--kabo-color-status-success)' : nameStatus === 'taken' ? 'var(--kabo-color-status-danger)' : 'var(--kabo-color-border-subtle)'}`,
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {nameStatus === 'taken' && (
              <p style={{ fontSize: 12, color: 'var(--kabo-color-status-danger)', margin: 0 }}>
                此名稱已被使用，試試 {trimmed}_2
              </p>
            )}
            {nameStatus === 'available' && (
              <p style={{ fontSize: 12, color: 'var(--kabo-color-status-success)', margin: 0 }}>可以使用</p>
            )}
            {nameStatus === 'idle' && <span />}
            <p style={{ fontSize: 12, color: 'var(--kabo-color-text-muted)', margin: 0 }}>{trimmed.length} / 30</p>
          </div>
        </div>

        <button
          onClick={() => { if (!invalid) onSave(name.trim(), avatar) }}
          disabled={invalid}
          style={{ height: 50, borderRadius: 'var(--kabo-radius-control)', background: invalid ? 'var(--kabo-color-border-subtle)' : 'var(--kabo-color-brand-primary)', color: invalid ? 'var(--kabo-color-text-muted)' : 'var(--kabo-color-bg-surface)', fontSize: 15, fontWeight: 700, border: 'none', cursor: invalid ? 'default' : 'pointer', width: '100%' }}
        >
          儲存
        </button>
      </div>
    </div>
  )
}

function ChangePasswordScreen({ onSave, onBack }: { onSave: () => void; onBack: () => void }) {
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [confirmPw, setConfirmPw] = useState('')
  const [error, setError] = useState('')

  const pwValid = /[A-Z]/.test(newPw) && /[0-9]/.test(newPw) && newPw.length >= 8

  function handleSave() {
    if (!oldPw) { setError('請輸入舊密碼'); return }
    if (!pwValid) { setError('新密碼需至少 8 字元且含大寫字母與數字'); return }
    if (newPw !== confirmPw) { setError('新密碼與確認密碼不一致'); return }
    onSave()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0 }}>
        <button className="icon-button" onClick={onBack} aria-label="返回個人頁"><Icon name="arrowLeft" /></button>
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)' }}>修改密碼</span>
      </div>
      <div style={{ flex: 1, padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {(['舊密碼', '新密碼', '確認新密碼'] as const).map((label, i) => {
          const vals = [oldPw, newPw, confirmPw]
          const setters = [setOldPw, setNewPw, setConfirmPw]
          return (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, color: 'var(--kabo-color-text-secondary)', fontWeight: 500 }}>{label}</label>
              <input
                type="password"
                value={vals[i]}
                onChange={(e) => { setters[i](e.target.value); setError('') }}
                style={{ height: 48, borderRadius: 'var(--kabo-radius-control)', border: '1px solid var(--kabo-color-border-subtle)', padding: '0 14px', fontSize: 15, background: 'var(--kabo-color-bg-canvas)', outline: 'none' }}
              />
            </div>
          )
        })}
        {error && <p style={{ fontSize: 12, color: 'var(--kabo-color-status-danger)', margin: 0 }}>{error}</p>}
        <button
          onClick={handleSave}
          style={{ height: 50, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-brand-primary)', color: 'var(--kabo-color-bg-surface)', fontSize: 15, fontWeight: 700, border: 'none', cursor: 'pointer', marginTop: 4 }}
        >
          儲存密碼
        </button>
      </div>
    </div>
  )
}

function LogoutScreen({ onConfirm, onBack }: { onConfirm: (all: boolean) => void; onBack: () => void }) {
  const [showAllDevices, setShowAllDevices] = useState(false)
  const [pw, setPw] = useState('')

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0 }}>
        <button className="icon-button" onClick={onBack} aria-label="返回個人頁"><Icon name="arrowLeft" /></button>
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)' }}>登出</span>
      </div>
      <div style={{ flex: 1, padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button
          onClick={() => onConfirm(false)}
          style={{ height: 50, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-bg-canvas)', color: 'var(--kabo-color-text-primary)', fontSize: 15, fontWeight: 600, border: '1px solid var(--kabo-color-border-subtle)', cursor: 'pointer' }}
        >
          登出此裝置
        </button>
        <button
          onClick={() => setShowAllDevices(true)}
          style={{ height: 50, borderRadius: 'var(--kabo-radius-control)', background: 'var(--kabo-color-status-danger-bg)', color: 'var(--kabo-color-status-danger)', fontSize: 15, fontWeight: 600, border: '1px solid var(--kabo-color-border-subtle)', cursor: 'pointer' }}
        >
          登出所有裝置
        </button>

        {showAllDevices && (
          <div style={{ background: 'var(--kabo-color-bg-canvas)', borderRadius: 'var(--kabo-radius-control)', padding: '16px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <p style={{ fontSize: 13, color: 'var(--kabo-color-text-primary)', fontWeight: 600, margin: 0 }}>請輸入密碼確認</p>
            <input
              type="password"
              value={pw}
              onChange={(e) => setPw(e.target.value)}
              placeholder="密碼"
              style={{ height: 44, borderRadius: 'var(--kabo-radius-control)', border: '1px solid var(--kabo-color-border-subtle)', padding: '0 14px', fontSize: 14, background: 'var(--kabo-color-bg-surface)', outline: 'none' }}
            />
            <button
              onClick={() => { if (pw) onConfirm(true) }}
              disabled={!pw}
              style={{ height: 44, borderRadius: 'var(--kabo-radius-control)', background: pw ? 'var(--kabo-color-status-danger)' : 'var(--kabo-color-border-subtle)', color: pw ? 'var(--kabo-color-bg-surface)' : 'var(--kabo-color-text-muted)', fontSize: 14, fontWeight: 700, border: 'none', cursor: pw ? 'pointer' : 'default' }}
            >
              確認登出所有裝置
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function maskPhone(phone: string) {
  return phone.slice(0, 2) + '••••' + phone.slice(-4)
}

function ReplacePhoneScreen({ currentPhone, onSuccess, onBack }: {
  currentPhone: string
  onSuccess: () => void
  onBack: () => void
}) {
  const { isPhoneUsed, replacePhone } = useGlobalStore()
  const online = useOnline()
  const [step, setStep] = useState<'phone' | 'otp'>('phone')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState('')
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault()
    const normalized = phone.replace(/\s/g, '')
    if (!/^09\d{8}$/.test(normalized)) {
      setPhoneError('請輸入正確的手機號碼（09xxxxxxxx）')
      return
    }
    if (normalized === currentPhone) {
      setPhoneError('請輸入與目前綁定不同的號碼。')
      return
    }
    if (isPhoneUsed(normalized)) {
      setPhoneError('此號碼已被其他帳號綁定，請使用其他號碼。')
      return
    }
    setStep('otp')
  }

  function handleDigitChange(i: number, val: string) {
    if (!/^\d*$/.test(val)) return
    const next = [...digits]
    next[i] = val.slice(-1)
    setDigits(next)
    setOtpError('')
    if (val && i < 5) inputs.current[i + 1]?.focus()
  }

  function handleOtpSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (digits.join('').length < 6) { setOtpError('請輸入完整 6 位數驗證碼'); return }
    if (digits.join('') !== '123456') { setOtpError('驗證碼不正確，請再試一次。'); return }
    const normalized = phone.replace(/\s/g, '')
    if (isPhoneUsed(normalized)) { setOtpError('此號碼已被其他帳號綁定，請重新輸入。'); return }
    replacePhone(normalized)
    onSuccess()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0 }}>
        <button className="icon-button" onClick={onBack} aria-label="返回帳號安全"><Icon name="arrowLeft" /></button>
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)' }}>更換手機號碼</span>
      </div>
      <div style={{ flex: 1, padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 16, overflowY: 'auto' }}>
        {step === 'phone' ? (
          <form onSubmit={handlePhoneSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>
              新號碼驗證成功後才會更換目前綁定。手機號碼不會公開。
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="replace-phone" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>新手機號碼</label>
              <input
                id="replace-phone"
                type="tel"
                autoComplete="tel"
                className="control"
                aria-invalid={!!phoneError}
                aria-describedby={phoneError ? 'replace-phone-error' : undefined}
                value={phone}
                onChange={(e) => { setPhone(e.target.value); setPhoneError('') }}
                placeholder="09xxxxxxxx"
                autoFocus
              />
              <FieldError id="replace-phone-error">{phoneError}</FieldError>
              <p style={{ fontSize: 11, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>（此為 prototype：輸入任意 09 開頭的手機號碼即可）</p>
            </div>
            <button type="submit" className="button" disabled={!online}>發送驗證碼</button>
            <button type="button" className="text-button" onClick={onBack}>取消</button>
          </form>
        ) : (
          <form onSubmit={handleOtpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>
              驗證碼已模擬發送至 <strong style={{ color: 'var(--kabo-color-text-primary)' }}>{phone}</strong>。
            </p>
            <p style={{ fontSize: 11, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>（此為 prototype：示範驗證碼為 123456）</p>
            <div className="otp-grid" role="group" aria-label="手機驗證碼" aria-describedby={otpError ? 'replace-otp-error' : undefined}>
              {digits.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { inputs.current[i] = el }}
                  type="text"
                  inputMode="numeric"
                  autoFocus={i === 0}
                  aria-label={`驗證碼第 ${i + 1} 位`}
                  value={d}
                  onChange={(e) => handleDigitChange(i, e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Backspace' && !d && i > 0) inputs.current[i - 1]?.focus() }}
                  maxLength={1}
                  style={{
                    width: '100%', minWidth: 0, height: 48, textAlign: 'center', fontSize: 20, fontWeight: 700,
                    borderRadius: 10, border: d ? '2px solid var(--kabo-color-brand-primary)' : '1px solid var(--kabo-color-border-subtle)',
                    background: 'var(--kabo-color-bg-canvas)', outline: 'none', color: 'var(--kabo-color-text-primary)',
                  }}
                />
              ))}
            </div>
            <FieldError id="replace-otp-error">{otpError}</FieldError>
            <button type="button" className="button button--secondary" onClick={() => { setStep('phone'); setOtpError(''); setDigits(['', '', '', '', '', '']) }}>修改輸入的手機號碼</button>
            <button type="submit" className="button" disabled={!online}>驗證</button>
            <button type="button" className="text-button" onClick={onBack}>取消驗證</button>
          </form>
        )}
      </div>
    </div>
  )
}

function AccountSecurityScreen({ onBack, onReplacePhone, onChangePassword, onLogout, notice }: {
  onBack: () => void
  onReplacePhone: () => void
  onChangePassword: () => void
  onLogout: () => void
  notice: string
}) {
  const currentUser = useGlobalStore((s) => s.currentUser)

  const googleOnly = currentUser.googleOnly === true
  const googleLinked = currentUser.googleLinked === true
  const loginMethod = googleOnly ? 'Google' : googleLinked ? '電子郵件與密碼、Google' : '電子郵件與密碼'
  const [reauthStep, setReauthStep] = useState<'none' | 'confirm' | 'done'>('none')

  if (reauthStep === 'confirm') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0 }}>
          <button className="icon-button" onClick={() => setReauthStep('none')} aria-label="返回帳號安全"><Icon name="arrowLeft" /></button>
          <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)' }}>登出所有裝置</span>
        </div>
        <div style={{ flex: 1, padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>請以 Google 再次驗證身分。</p>
          <button className="button" onClick={() => setReauthStep('done')}>使用 Google 驗證（模擬）</button>
          <button className="text-button" onClick={() => setReauthStep('none')}>← 返回帳號安全</button>
        </div>
      </div>
    )
  }

  if (reauthStep === 'done') {
    onLogout()
    return null
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', borderBottom: '1px solid var(--kabo-color-border-subtle)', flexShrink: 0 }}>
        <button className="icon-button" onClick={onBack} aria-label="返回個人頁"><Icon name="arrowLeft" /></button>
        <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)' }}>帳號安全</span>
      </div>
      <div style={{ flex: 1, padding: '24px 16px', display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto' }}>
        {notice && (
          <p style={{ fontSize: 13, color: 'var(--kabo-color-status-success)', background: 'var(--kabo-color-status-success-bg, #f0fdf4)', borderRadius: 8, padding: '10px 14px', margin: 0 }} role="status">
            {notice}
          </p>
        )}

        <section aria-label="綁定手機">
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 12px' }}>綁定手機</h2>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, color: 'var(--kabo-color-text-primary)' }}>
                {currentUser.phone ? maskPhone(currentUser.phone) : '未綁定'}
              </span>
              {currentUser.phoneVerified && (
                <span style={{ fontSize: 12, color: 'var(--kabo-color-status-success)', fontWeight: 600 }}>已驗證</span>
              )}
            </div>
            {currentUser.phoneVerified && (
              <button
                className="button button--secondary"
                onClick={onReplacePhone}
                style={{ fontSize: 13 }}
              >
                更換手機號碼
              </button>
            )}
          </div>
        </section>

        <hr style={{ border: 'none', borderTop: '1px solid var(--kabo-color-border-subtle)', margin: 0 }} />

        <section aria-label="登入方式">
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 12px' }}>登入方式</h2>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: '0 0 12px' }}>{loginMethod}</p>
          {!googleOnly && (
            <button className="button button--secondary" style={{ fontSize: 13, width: '100%' }} onClick={onChangePassword}>
              修改密碼
            </button>
          )}
          {googleOnly && (
            <button
              className="button"
              style={{ background: 'var(--kabo-color-status-danger-bg, #fff1f0)', color: 'var(--kabo-color-status-danger)', border: '1px solid var(--kabo-color-border-subtle)', fontSize: 13, width: '100%' }}
              onClick={() => setReauthStep('confirm')}
            >
              登出所有裝置
            </button>
          )}
        </section>
      </div>
    </div>
  )
}

// ── Main page ──────────────────────────────────────────────────
type Screen = 'main' | 'edit-profile' | 'change-password' | 'logout' | 'account-security' | 'replace-phone'

export default function ProfilePage() {
  const navigate = useNavigate()
  const currentUser = useGlobalStore((s) => s.currentUser)
  const { setDisplayName, setAvatar, logout } = useGlobalStore()
  const groupBuys = useGroupBuyStore((s) => s.groupBuys)
  const unreadCount = useNotificationStore((s) => s.unreadCount(currentUser.id))
  const [screen, setScreen] = useState<Screen>('main')
  const [securityNotice, setSecurityNotice] = useState('')
  const showToast = useToast((state) => state.show)


  if (!currentUser.isLoggedIn) {
    return (
      <div className="workspace-page">
        <header className="workspace-heading"><h1 className="page-title">個人</h1></header>
        <EmptyState icon="user" title="請先登入" description="登入後即可管理個人資料。">
          <Link className="button" to="/login">前往登入</Link>
        </EmptyState>
      </div>
    )
  }

  if (screen === 'edit-profile') {
    return (
      <>
        <EditProfileScreen
          currentName={currentUser.name}
          currentAvatar={currentUser.avatar}
          onSave={(name, avatar) => {
            setDisplayName(name)
            setAvatar(avatar)
            showToast('個人資料已更新')
            setScreen('main')
          }}
          onBack={() => setScreen('main')}
        />
      </>
    )
  }

  if (screen === 'change-password') {
    return (
      <>
        <ChangePasswordScreen
          onSave={() => { showToast('密碼已更新'); setScreen('main') }}
          onBack={() => setScreen('main')}
        />
      </>
    )
  }

  if (screen === 'logout') {
    return (
      <LogoutScreen
        onConfirm={(all) => {
          logout()
          navigate('/login')
          if (all) showToast('已登出所有裝置')
        }}
        onBack={() => setScreen('main')}
      />
    )
  }

  if (screen === 'replace-phone') {
    return (
      <ReplacePhoneScreen
        currentPhone={currentUser.phone ?? ''}
        onSuccess={() => {
          setSecurityNotice('手機號碼已更新。')
          setScreen('account-security')
        }}
        onBack={() => { setSecurityNotice(''); setScreen('account-security') }}
      />
    )
  }

  if (screen === 'account-security') {
    return (
      <AccountSecurityScreen
        onBack={() => { setSecurityNotice(''); setScreen('main') }}
        onReplacePhone={() => { setSecurityNotice(''); setScreen('replace-phone') }}
        onChangePassword={() => setScreen('change-password')}
        onLogout={() => { logout(); navigate('/login') }}
        notice={securityNotice}
      />
    )
  }

  // Stats
  const myGroupBuys = groupBuys.filter((g) => g.sellerId === currentUser.id)
  const activeCount = myGroupBuys.filter((g) => g.status === '進行中').length
  const completedCount = myGroupBuys.filter((g) => g.status === '已完成').length

  const menu: { label: string; icon: IconName; action: () => void; badge?: number; danger?: boolean }[] = [
    { label: '我的拼單', icon: 'bag', action: () => navigate('/my-group-buys') },
    { label: '收藏的拼單', icon: 'bookmark', action: () => navigate('/favorites') },
    { label: '通知', icon: 'bell', action: () => navigate('/notifications'), badge: unreadCount },
    { label: '編輯個人資料', icon: 'user', action: () => setScreen('edit-profile') },
    { label: '帳號安全', icon: 'lock', action: () => setScreen('account-security') },
    { label: '服務條款', icon: 'document', action: () => navigate('/terms') },
    { label: '隱私政策', icon: 'lock', action: () => navigate('/privacy') },
    { label: '登出', icon: 'logout', action: () => setScreen('logout'), danger: true },
  ]

  return (
    <div className="workspace-page profile-page">
      <header className="workspace-heading"><h1 className="page-title">個人</h1></header>
      <section className="workspace-panel profile-intro" aria-label="個人資料">
        <span className="profile-intro__avatar" aria-hidden="true">{currentUser.avatar || currentUser.name.charAt(0)}</span>
        <div className="profile-intro__name">
          <h2>{currentUser.name}</h2>
          <button className="text-button" onClick={() => setScreen('edit-profile')}><Icon name="edit" size={17} />編輯</button>
        </div>
        <dl>
          <div><dt>進行中拼單</dt><dd>{activeCount}</dd></div>
          <div><dt>已完成拼單</dt><dd>{completedCount}</dd></div>
        </dl>
      </section>
      <div className="workspace-panel profile-menu">
        {menu.map(({ label, icon, action, badge, danger }) => (
          <button className="profile-menu__action" data-danger={danger} key={label} onClick={action}>
            <Icon name={icon} />
            <span>{label}</span>
            {badge ? <span className="count-pill">{badge}</span> : <Icon name="chevron" size={16} />}
          </button>
        ))}
      </div>
    </div>
  )
}
