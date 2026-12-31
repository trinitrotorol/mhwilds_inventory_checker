import { useEffect, useRef, useState } from 'react'
import { MAX_CATALOG_BYTES, parseBoundedJson, parseCatalog, type CheckerCatalog } from '../domain'
import { useLocale } from '../i18n/context'

export function CatalogUnavailable({ onLoad, onRetry }: {
  onLoad: (catalog: CheckerCatalog) => void
  onRetry: () => void
}) {
  const { t } = useLocale()
  const [error, setError] = useState(false)
  const [reading, setReading] = useState(false)
  const request = useRef(0)
  useEffect(() => () => { request.current++ }, [])

  async function open(file: File) {
    const id = ++request.current
    setReading(true)
    setError(false)
    try {
      if (file.size > MAX_CATALOG_BYTES) throw new Error('Catalog too large')
      const data = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (request.current !== id) return
      onLoad(parseCatalog(parseBoundedJson(data, MAX_CATALOG_BYTES)))
    } catch {
      if (request.current === id) setError(true)
    } finally {
      if (request.current === id) setReading(false)
    }
  }

  return (
    <div className="empty-state">
      <h3>{t('カタログを取得できませんでした')}</h3>
      <p>{t('通信状態を確認して再試行してください。保存済みの所持情報は変更していません。')}</p>
      <button className="primary" disabled={reading} onClick={onRetry}>{t('カタログを再読込み')}</button>
      <p>{t('配布用の checker-catalog.json をお持ちの場合は、この画面だけで読み込めます。ファイルは送信されません。')}</p>
      <label className="file-button">
        {t('カタログをファイルから開く')}
        <input type="file" accept="application/json,.json" disabled={reading}
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) void open(file)
            event.target.value = ''
          }} />
      </label>
      {reading && <p role="status">{t('カタログを検証しています…')}</p>}
      {error && <p className="field-error" role="alert">
        {t('カタログを開けません。16 MiB以下の正しい checker-catalog.json を選び直してください。')}
      </p>}
    </div>
  )
}
