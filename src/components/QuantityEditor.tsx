import { useId, useRef, useState } from 'react'
import { useLocale } from '../i18n/context'
import { readQuantity } from '../ui/selectors'

type Props = {
  name: string
  value: number
  unchecked?: boolean
  revision: number
  disabled?: boolean
  onChange: (value: number, expectedRevision: number) => boolean
  onAdjust: (delta: number) => void
}

export function QuantityEditor({ name, value, unchecked, revision, disabled, onChange, onAdjust }: Props) {
  const { t } = useLocale()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<{ value: string; revision: number } | null>(null)
  const [error, setError] = useState('')
  const stale = draft !== null && draft.revision !== revision
  const message = stale ? t("編集中に保存内容が更新されました。入力中の値は未保存です。最新の保存値は{0}個です。確認してから入力し直してください。", value) : error
  function commit() {
    if (draft === null || stale) return
    const count = readQuantity(draft.value)
    if (count === null) {
      setError(t("0以上の安全な整数を入力してください。空欄・小数は保存されません。"))
      return
    }
    if (!onChange(count, draft.revision)) {
      setError(t("保存内容が更新されています。入力中の値は未保存です。最新の保存値を確認してください。"))
      return
    }
    setDraft(null)
    setError('')
  }
  return <div className="quantity-control">
    <div className="quantity-buttons">
      <button type="button" data-step="decrease" disabled={disabled || stale || value === 0} aria-label={t("{0}を1個減らす", name)} onClick={() => { setDraft(null); setError(''); onAdjust(-1) }}>−</button>
      <input ref={input} data-step="quantity" id={id} type="text" inputMode="numeric" aria-label={t("{0}の所持数", name)}
        aria-invalid={Boolean(message)} aria-describedby={message ? `${id}-error` : undefined}
        disabled={disabled} value={draft?.value ?? (unchecked ? '' : String(value))} placeholder="—"
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => { const value = event.target.value; setDraft((current) => ({ value, revision: current?.revision ?? revision })); setError('') }} onBlur={commit} onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Enter') { event.preventDefault(); commit() }
        if (event.key === 'Escape') { setDraft(null); setError('') }
      }} />
      <button type="button" data-step="increase" disabled={disabled || stale || value === Number.MAX_SAFE_INTEGER} aria-label={t("{0}を1個増やす", name)} onClick={() => { setDraft(null); setError(''); onAdjust(1) }}>＋</button>
    </div>
    {String(value).length > 5 && <p className="full-count">{t('保存値 {0}個', value)}</p>}
    {message && <p id={`${id}-error`} className="field-error" role="alert">{t(message)}</p>}
    {stale && <button type="button" aria-label={t('{0}の入力を最新の保存値に戻す', name)}
      onClick={() => {
        setDraft(null)
        setError('')
        input.current?.focus()
      }}>{t('最新の保存値に戻す')}</button>}
  </div>
}
