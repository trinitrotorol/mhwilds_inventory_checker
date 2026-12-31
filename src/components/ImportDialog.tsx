import { useMemo, useState } from 'react'
import type { CheckerCatalog, InventoryProfile } from '../domain'
import type { Marks, previewCheckerImport } from '../domain/marks'
import { useLocale } from '../i18n/context'
import { countUnit } from '../i18n/messages'
import { localizedProfileWarnings } from '../i18n/warnings'
import { Modal } from './Modal'

type Props = {
  preview: ReturnType<typeof previewCheckerImport>
  catalog: CheckerCatalog
  hasMarks: boolean
  recovery: boolean
  stale: boolean
  disabled: boolean
  onClose: () => void
  onApply: (profile: InventoryProfile, marks: Marks) => void
}

export function ImportDialog({ preview, catalog, hasMarks, recovery, stale, disabled, onClose, onApply }: Props) {
  const { t, locale } = useLocale()
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const warnings = useMemo(() => localizedProfileWarnings(preview.imported, catalog, locale),
    [preview, catalog, locale])
  const merge = mode === 'merge'
  const target = preview[mode]
  const marks = merge ? preview.mergedMarks : preview.importedMarks
  return (
    <Modal title={t('バックアップの取込確認')} onClose={onClose}>
      <p>{t('バックアップの更新日時：')}{preview.imported.updated_at}</p>
      <dl className="preview-counts">
        <dt>{t('装飾品')}</dt><dd>{preview.counts.decorations}{countUnit(locale, '種類', preview.counts.decorations)}</dd>
        <dt>{t('固定護石')}</dt><dd>{preview.counts.fixed_charms}{countUnit(locale, '種類', preview.counts.fixed_charms)}</dd>
        <dt>{t('鑑定護石')}</dt><dd>{preview.counts.appraisal_charms}{countUnit(locale, '個体', preview.counts.appraisal_charms)}</dd>
      </dl>
      {preview.extended && (
        <p>{t('0個で確認 {0}種類、お気に入り {1}個体',
          preview.importedMarks.zero_decorations.length, preview.importedMarks.favorites.length)}</p>
      )}
      <fieldset>
        <legend>{t('取込方法を選択')}</legend>
        <label className="radio-label">
          <input type="radio" name="import-mode" checked={merge} onChange={() => setMode('merge')} />
          {t('現在の所持情報と統合')}
        </label>
        <p className="muted">{t('同じIDは所持数の大きい方を採用します。加算しません。')}</p>
        <label className="radio-label">
          <input type="radio" name="import-mode" checked={!merge} onChange={() => setMode('replace')} />
          {t('バックアップで全体を置換')}
        </label>
        <p className="muted">{t('現在の登録内容をバックアップの内容に入れ替えます。')}</p>
      </fieldset>
      {hasMarks && !merge && (
        <p className="notice warning">{t('現在の確認状況とお気に入りも置き換わります。通常のJSONにはこの情報が含まれません。')}</p>
      )}
      {target && (
        <p role="status">
          {t('変更対象：')}{preview.changes[mode]}{countUnit(locale, '件', preview.changes[mode])}
          {(hasMarks || preview.extended) && t('、確認情報の変更 {0}件', preview.markChanges[mode])}
        </p>
      )}
      {warnings.length > 0 && <ul className="notice warning">
        {warnings.map((warning) => <li key={warning}>{warning}</li>)}
      </ul>}
      {merge && preview.conflicts.length > 0 && (
        <div className="notice error">
          <strong>{t('個体IDの能力が衝突しているため統合できません。')}</strong>
          <p>{t('いったんキャンセルし、下記の個体の能力を確認してから、正しいバックアップを選び直してください。')}</p>
          <ul>{preview.conflicts.map((conflict) => <li key={conflict}>{conflict}</li>)}</ul>
        </div>
      )}
      {merge && preview.marksOverflow && (
        <div role="alert" className="notice error">
          <p>{t('統合後の確認情報が件数上限を超えるため、統合できません。')}</p>
          <p>{t('キャンセルして現在の確認情報付きJSONを保存してください。元のファイルを残し、確認情報やお気に入りを減らしてから再度統合してください。')}</p>
        </div>
      )}
      {stale && <p className="notice error" role="alert">
        {t('プレビュー後に所持情報が更新されました。閉じてJSONを読み込み直してください。')}
      </p>}
      {recovery && <p className="notice warning">
        {t('破損した保存データを復旧用に保持して、このバックアップから復元します。')}
      </p>}
      <div className="dialog-actions">
        <button autoFocus onClick={onClose}>{t('キャンセル')}</button>
        <button className="primary" disabled={stale || disabled || !target}
          onClick={() => { if (target && !stale && !disabled) onApply(target, marks) }}>
          {t(merge ? '統合して保存' : '全体を置換して保存')}
        </button>
      </div>
    </Modal>
  )
}
