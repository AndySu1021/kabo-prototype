import { useNavigate } from 'react-router-dom'

export default function TermsPage() {
  const navigate = useNavigate()

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh', background: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '12px 16px', borderBottom: '1px solid #F0F0F0', gap: 8 }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--kabo-color-text-primary)', padding: 0 }}>←</button>
        <h1 style={{ fontSize: 17, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: 0 }}>服務條款</h1>
      </div>
      <div style={{ padding: '20px 20px 40px', display: 'flex', flexDirection: 'column', gap: 16, lineHeight: 1.7 }}>
        <p style={{ fontSize: 13, color: 'var(--kabo-color-text-muted)', margin: 0 }}>最後更新：2026-11-28</p>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>1. 服務說明</h2>
          <p style={{ fontSize: 14, color: '#444', margin: 0 }}>KABO 是 K-pop 粉絲拼單撮合平台，提供賣家建立拼單、買家加入參與的媒合服務。平台不介入金流與物流，所有交易由買賣雙方自行協商。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>2. 使用者責任</h2>
          <p style={{ fontSize: 14, color: '#444', margin: 0 }}>使用者應確保所提供的資訊真實正確，並對自己在平台上的行為負責。賣家負責如實描述商品並履行拼單承諾；買家應依約支付款項。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>3. 帳號安全</h2>
          <p style={{ fontSize: 14, color: '#444', margin: 0 }}>請妥善保管帳號密碼。如發現帳號遭到未授權使用，請立即聯繫客服。每組手機號碼僅能綁定一個帳號。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>4. 免責聲明</h2>
          <p style={{ fontSize: 14, color: '#444', margin: 0 }}>KABO 僅提供撮合服務，不對買賣雙方之交易結果負責。平台不保證賣家信用，請謹慎評估交易風險。</p>
        </section>

        <section>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--kabo-color-text-primary)', margin: '0 0 8px' }}>5. 廣告標示</h2>
          <p style={{ fontSize: 14, color: '#444', margin: 0 }}>平台上的廣告內容會標示「廣告」字樣。廣告內容由廣告主提供，與 KABO 立場無關。</p>
        </section>
      </div>
    </div>
  )
}
