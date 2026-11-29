import { useState } from 'react'
import { type UserRole, useGlobalStore } from '../../core/store/globalStore'

const roles: { value: UserRole; label: string }[] = [
  { value: 'seller', label: '賣家' },
  { value: 'buyer-joined', label: '買家（已加入）' },
  { value: 'buyer-unjoined', label: '買家（未加入）' },
  { value: 'guest', label: '訪客' },
]

export default function DevPanel() {
  const [open, setOpen] = useState(false)
  const { currentUser, setRole } = useGlobalStore()

  if (import.meta.env.PROD) return null

  return (
    <div style={{ position: 'fixed', bottom: 72, left: 8, zIndex: 9999 }}>
      {open ? (
        <div style={{
          background: '#fff',
          border: '1px solid var(--kabo-color-border-subtle)',
          borderRadius: 12,
          boxShadow: '0 4px 16px rgba(0,0,0,0.12)',
          padding: 12,
          width: 160,
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--kabo-color-text-secondary)' }}>DEV PANEL</span>
            <button onClick={() => setOpen(false)} style={{ fontSize: 12, color: 'var(--kabo-color-text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}>✕</button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {roles.map((r) => (
              <button
                key={r.value}
                onClick={() => setRole(r.value)}
                style={{
                  textAlign: 'left',
                  fontSize: 12,
                  padding: '6px 8px',
                  borderRadius: 8,
                  border: 'none',
                  cursor: 'pointer',
                  background: currentUser.role === r.value ? 'var(--kabo-color-brand-primary)' : 'var(--kabo-color-bg-canvas)',
                  color: currentUser.role === r.value ? '#fff' : 'var(--kabo-color-text-primary)',
                  fontWeight: currentUser.role === r.value ? 600 : 400,
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button
          onClick={() => setOpen(true)}
          style={{
            background: 'var(--kabo-color-brand-primary)',
            color: '#fff',
            fontSize: 10,
            fontWeight: 700,
            padding: '4px 8px',
            borderRadius: 999,
            border: 'none',
            cursor: 'pointer',
            opacity: 0.8,
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          }}
        >
          {roles.find(r => r.value === currentUser.role)?.label ?? 'DEV'}
        </button>
      )}
    </div>
  )
}
