import Modal from './Modal'
import Icon from './Icon'
import { useRef, useState } from 'react'
import { useOnline } from './useFeedback'
import { FieldError } from './FormField'
import { useGlobalStore } from '../../core/store/globalStore'

interface Props {
  onClose: () => void
  onSuccess?: () => void
}

type Step = 'phone' | 'otp'

export default function PhoneBindingModal({ onClose, onSuccess }: Props) {
  const { setPhoneVerified, isPhoneUsed } = useGlobalStore()
  const online = useOnline()
  const [step, setStep] = useState<Step>('phone')
  const [phone, setPhone] = useState('')
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [phoneError, setPhoneError] = useState('')
  const [otpError, setOtpError] = useState('')
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  function handlePhoneSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!navigator.onLine) return
    const normalized = phone.replace(/\s/g, '')
    if (!/^09\d{8}$/.test(normalized)) {
      setPhoneError('請輸入正確的手機號碼（09xxxxxxxx）')
      return
    }
    if (isPhoneUsed(normalized)) {
      setPhoneError('此號碼已被其他帳號綁定，請使用其他號碼')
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
    if (!navigator.onLine) return
    if (digits.join('').length < 6) { setOtpError('請輸入完整 6 位數驗證碼'); return }
    if (digits.join('') !== '123456') { setOtpError('驗證碼不正確，請再試一次。'); return }
    const normalized = phone.replace(/\s/g, '')
    if (isPhoneUsed(normalized)) { setOtpError('此號碼已被其他帳號綁定，請重新輸入。'); return }
    setPhoneVerified(normalized)
    onSuccess?.()
    onClose()
  }

  return (
    <Modal title={step === 'phone' ? '綁定手機號碼' : '輸入驗證碼'} onCancel={onClose} sheet>
      <button className="icon-button modal-close" onClick={onClose} aria-label="關閉手機綁定"><Icon name="close" /></button>
      {step === 'phone' ? (
        <form onSubmit={handlePhoneSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: '0 0 4px' }}>請輸入你的手機號碼以進行身份驗證</p>
            <p className="modal-note"><Icon name="lock" size={15} />手機號碼不會被公開展示</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label htmlFor="binding-phone" style={{ fontSize: 13, fontWeight: 600, color: 'var(--kabo-color-text-primary)' }}>手機號碼</label>
            <input
              id="binding-phone"
              type="tel"
              autoComplete="tel"
              className="control"
              aria-invalid={!!phoneError}
              aria-describedby={phoneError ? 'binding-phone-error' : undefined}
              value={phone}
              onChange={(e) => { setPhone(e.target.value); setPhoneError('') }}
              placeholder="09xxxxxxxx"
              autoFocus
            />
            <FieldError id="binding-phone-error">{phoneError}</FieldError>
            <p style={{ fontSize: 11, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>（此為 prototype：輸入任意 09 開頭的手機號碼即可）</p>
          </div>
          <button type="submit" className="button" disabled={!online}>
            送出驗證碼
          </button>
        </form>
      ) : (
        <form onSubmit={handleOtpSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <p style={{ fontSize: 14, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>
            驗證碼已傳送至 <strong style={{ color: 'var(--kabo-color-text-primary)' }}>{phone}</strong>
          </p>
          <p style={{ fontSize: 11, color: 'var(--kabo-color-text-secondary)', margin: 0 }}>（此為 prototype：示範驗證碼為 123456）</p>
          <div className="otp-grid" role="group" aria-label="手機驗證碼" aria-describedby={otpError ? 'binding-otp-error' : undefined}>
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
                  width: "100%", minWidth: 0, height: 48, textAlign: 'center', fontSize: 20, fontWeight: 700,
                  borderRadius: 10, border: d ? '2px solid var(--kabo-color-brand-primary)' : '1px solid var(--kabo-color-border-subtle)',
                  background: 'var(--kabo-color-bg-canvas)', outline: 'none', color: 'var(--kabo-color-text-primary)',
                }}
              />
            ))}
          </div>
          <FieldError id="binding-otp-error">{otpError}</FieldError>
          <button type="button" className="button button--secondary" onClick={() => { setStep('phone'); setOtpError(''); setDigits(['', '', '', '', '', '']) }}>更改手機號碼</button>
          <button type="submit" className="button" disabled={!online}>
            驗證
          </button>
        </form>
      )}
    </Modal>
  )
}
