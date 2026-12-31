import { useState } from 'react'
import { toSearchInventory, type CheckerCatalog, type InventoryProfile } from '../domain'
import { useLocale } from '../i18n/context'
import { localizedProfileWarnings } from '../i18n/warnings'
import { downloadText } from '../ui/download'
import { Modal } from './Modal'

interface Props {
  profile: InventoryProfile
  catalog: CheckerCatalog
  revision: number
  disabled: boolean
}

export function SearchExport({ profile, catalog, revision, disabled }: Props) {
  const { t, locale } = useLocale()
  const [preview, setPreview] = useState<{ revision: number, catalog: string } | null>(null)
  const [acknowledged, setAcknowledged] = useState(false)
  const result = preview && toSearchInventory(profile, catalog, {
    acknowledgeCatalogChange: acknowledged,
    excludeInvalid: acknowledged,
  })
  const stale = preview && (preview.revision !== revision || preview.catalog !== catalog.revision)
  const warnings = preview ? localizedProfileWarnings(profile, catalog, locale) : []

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => {
        setAcknowledged(false)
        setPreview({ revision, catalog: catalog.revision })
      }}>{t('検索用JSONを作成')}</button>
      {result && (
        <Modal title={t('検索用の所持情報')} onClose={() => setPreview(null)}>
          <p>{t('検索に必要なID、個数、護石の能力だけを書き出します。個体IDは連番にし、ラベル・お気に入り・保存日時は含めません。')}</p>
          <p>{t('未確認の装飾品は0個として扱います。このJSONから所持情報を復元することはできません。')}</p>
          {stale ? (
            <p role="alert" className="notice warning">{t('プレビュー後に所持情報が更新されました。閉じて作成し直してください。')}</p>
          ) : result.status === 'invalid' ? (
            <p role="alert" className="notice error">
              {t('カタログ版か件数が検索仕様に合いません。カタログを更新し、登録件数を確認してください。')}
            </p>
          ) : (
            <>
              {warnings.length > 0 && (
                <>
                  <ul className="notice warning">{warnings.map((message) => <li key={message}>{message}</li>)}</ul>
                  <label className="radio-label">
                    <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
                    {t('現在のカタログを使い、検索に使えない項目を今回の出力から除外します。保存内容は変わりません。')}
                  </label>
                </>
              )}
              {result.status === 'ready' && (
                <p role="status">{t('装飾品 {0}種類、固定護石 {1}種類、鑑定護石 {2}個体を出力します。',
                  result.snapshot.decorations.length, result.snapshot.fixed_charms.length, result.snapshot.appraisal_charms.length)}</p>
              )}
            </>
          )}
          <div className="dialog-actions">
            <button type="button" onClick={() => setPreview(null)}>{t('キャンセル')}</button>
            <button type="button" className="primary" disabled={Boolean(stale) || disabled || result.status !== 'ready'}
              onClick={() => {
                if (result.status !== 'ready' || disabled || stale) return
                downloadText(JSON.stringify(result.snapshot, null, 2) + '\n', 'mhwilds-search-inventory-v1.json')
                setPreview(null)
              }}>{t('検索用JSONを保存')}</button>
          </div>
        </Modal>
      )}
    </>
  )
}
