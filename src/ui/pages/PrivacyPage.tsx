import { useNavigate } from 'react-router-dom'

export default function PrivacyPage() {
  const navigate = useNavigate()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #F0F0F0', gap: 8 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--kabo-color-text-primary)', padding: 0 }}>←</button>
        <h1 style={{ fontSize: 17, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: 0 }}>隱私政策</h1>
      </div>
      <div style={{ padding: '20px 20px 40px', display: 'flex', flexDirection: 'column', gap: 16, lineHeight: 1.7 }}>
        <p style={{ fontSize: 13, color: 'var(--kabo-color-text-muted)', margin: 0 }}>最後更新：2026-11-28</p>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>1. 收集的資訊</h2>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>我們收集您的電子郵件、顯示名稱、頭像，以及綁定的手機號碼（僅用於身份驗證，不會公開展示）。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>2. 資訊使用</h2>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>收集的資訊用於帳號管理、身份驗證、通知發送，以及改善平台服務品質。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>3. 聊天訊息保留</h2>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>聊天紀錄用於拼單溝通及查閱往來，訊息自傳送起約保留 12 個月，由平台人工清理。參與結束後，雙方仍可在既有聊天室傳訊及查看保留中的訊息。你可依本政策的聯絡方式提出刪除、停止處理或停止利用的個資請求。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>4. 資訊分享</h2>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>我們不會將您的個人資訊出售給第三方。在法律要求或保護使用者安全的情況下，可能依法提供相關資訊。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>5. 聯絡我們</h2>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>如有隱私相關問題，請聯繫 privacy@kabo.app</p>
        </section>
      </div>
    </div>
  )
}
