import type { ReactNode } from 'react'

export function FieldError({ id, children }: { id: string; children?: ReactNode }) {
  return children ? <p className="field-error" id={id} role="alert">{children}</p> : null
}

export function FormField({ label, inputId, required, hint, error, children }: {
  label: string
  inputId?: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="group-form__field">
      <div className="group-form__label">
        {inputId ? <label htmlFor={inputId}>{label}</label> : <span>{label}</span>}
        {required && <span className="field-required" aria-hidden="true">必填</span>}
        {hint && <span className="detail-small">（{hint}）</span>}
      </div>
      {children}
      <FieldError id={(inputId ?? 'group-categories') + '-error'}>{error}</FieldError>
    </div>
  )
}
