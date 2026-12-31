import { useLocale } from '../i18n/context'
import { countUnit } from '../i18n/messages'
import type { InventoryPage } from '../ui/useInventoryPage'

export function PageSize({ page }: { page: InventoryPage }) {
  const { t } = useLocale()
  return (
    <label>{t('表示件数')}
      <select value={page.limit} onChange={(event) => page.resize(Number(event.currentTarget.value))}>
        {[20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
        <option value="0">{t('全件')}</option>
      </select>
    </label>
  )
}

type CountProps = {
  page: InventoryPage
  matched: number
  total: number
  unit: '種類' | '個体'
}

export function ListCount({ page, matched, total, unit }: CountProps) {
  const { locale } = useLocale()
  const { start, end, pages } = page
  const count = pages === 1 ? total : matched
  const suffix = countUnit(locale, unit, count)
  if (pages === 1) return <span role="status">{matched} / {total}{suffix}</span>
  const range = start + 1 === end
    ? (locale === 'ja' ? `${end}件目` : end)
    : `${start + 1}${locale === 'ja' ? '〜' : '–'}${end}`
  return <span role="status">{range}{locale === 'ja' ? ' / ' : ' of '}{count}{suffix}</span>
}

export function PageNavigation({ page }: { page: InventoryPage }) {
  const { t } = useLocale()
  if (page.pages === 1) return null
  return (
    <nav className="list-pages" aria-label={t('一覧のページ切り替え')}>
      <button type="button" disabled={page.current === 0} aria-label={t('前のページ')}
        onClick={() => page.move(page.current - 1)}>
        <span>{t('前のページ')}</span><span aria-hidden="true">←</span>
      </button>
      <select value={page.current} aria-label={t('ページを選択')}
        onChange={(event) => page.move(Number(event.currentTarget.value))}>
        {Array.from({ length: page.pages }, (_, index) => (
          <option key={index} value={index}>{index + 1} / {page.pages}</option>
        ))}
      </select>
      <button type="button" disabled={page.current === page.pages - 1} aria-label={t('次のページ')}
        onClick={() => page.move(page.current + 1)}>
        <span>{t('次のページ')}</span><span aria-hidden="true">→</span>
      </button>
    </nav>
  )
}
