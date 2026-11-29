import { useToast } from '../components/useFeedback'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useGlobalStore } from '../../core/store/globalStore'
import { useGroupBuyStore } from '../../core/store/groupBuyStore'
import { useNotificationStore } from '../../core/store/notificationStore'
import { hashBgColor, PRESET_ANIMALS } from '../../core/utils/avatar'
import EmptyState from '../components/EmptyState'
import Icon, { type IconName } from '../components/Icon'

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

// ── Main page ──────────────────────────────────────────────────
type Screen = 'main' | 'edit-profile' | 'change-password' | 'logout'

export default function ProfilePage() {
  const navigate = useNavigate()
  const currentUser = useGlobalStore((s) => s.currentUser)
  const { setDisplayName, setAvatar, logout } = useGlobalStore()
  const groupBuys = useGroupBuyStore((s) => s.groupBuys)
  const unreadCount = useNotificationStore((s) => s.unreadCount(currentUser.id))
  const [screen, setScreen] = useState<Screen>('main')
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

  // Stats
  const myGroupBuys = groupBuys.filter((g) => g.sellerId === currentUser.id)
  const activeCount = myGroupBuys.filter((g) => g.status === '進行中').length
  const completedCount = myGroupBuys.filter((g) => g.status === '已完成').length

  const menu: { label: string; icon: IconName; action: () => void; badge?: number; danger?: boolean }[] = [
    { label: '我的拼單', icon: 'bag', action: () => navigate('/my-group-buys') },
    { label: '收藏的拼單', icon: 'bookmark', action: () => navigate('/favorites') },
    { label: '通知', icon: 'bell', action: () => navigate('/notifications'), badge: unreadCount },
    { label: '帳號設定', icon: 'user', action: () => setScreen('edit-profile') },
    { label: '修改密碼', icon: 'lock', action: () => setScreen('change-password') },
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
