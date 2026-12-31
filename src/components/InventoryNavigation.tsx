import type { CheckerCatalog, InventoryProfile } from '../domain'
import { useLocale } from '../i18n/context'
import { serviceRoutes } from '../routes'
import type { InventoryKind, inventorySummary } from '../ui/selectors'

export function ItemSymbol({ kind }: { kind: InventoryKind }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      {kind === 'decorations' ? (
        <path d="M3 9 7.5 4h9L21 9l-9 12L3 9Zm0 0h18M9 9l3-5 3 5-3 12L9 9Z" />
      ) : (
        <>
          <path d="M7 3c0 3 2 5 5 5s5-2 5-5M12 8l7 6-7 7-7-7 7-6Z" />
          {kind === 'fixed_charms' ? <circle cx="12" cy="14.5" r="2" /> :
            <path d="m12 11 1 2.5 2.5 1-2.5 1L12 18l-1-2.5-2.5-1 2.5-1 1-2.5ZM20 5v4m-2-2h4" />}
        </>
      )}
    </svg>
  )
}

export function SiteHeader() {
  const { t, locale, setLocale } = useLocale()
  const routes = serviceRoutes()
  return (
    <header className="site-header">
      <a className="brand" href={routes.checker} aria-label={t('MHWILDS 所持品チェッカー ホーム')}>
        <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
          <path fill="currentColor" d="m20 0 19 20-19 20L1 20Z" />
          <path fill="none" stroke="white" strokeWidth="2" d="m10 20 10-11 10 11-10 11-10-11Zm5 0 5-5 5 5-5 5-5-5Z" />
        </svg>
        <span>MHWILDS<small>INVENTORY CHECKER</small></span>
      </a>
      <label className="language-select">
        <span>言語 / Language</span>
        <select value={locale} onChange={(event) => setLocale(event.target.value === 'en' ? 'en' : 'ja')}>
          <option value="ja" lang="ja">日本語</option>
          <option value="en" lang="en">English</option>
        </select>
      </label>
      <a className="sim-link" href={routes.simulator}>{t('スキルシミュレーター ')}<span aria-hidden="true">↗</span></a>
    </header>
  )
}

type Props = {
  catalog: CheckerCatalog | null
  profile: InventoryProfile
  summary: ReturnType<typeof inventorySummary> | null
  category: InventoryKind
  onChange: (kind: InventoryKind) => void
}

export function CategoryNavigation({ catalog, profile, summary, category, onChange }: Props) {
  const { t } = useLocale()
  const groups = [
    { kind: 'decorations', label: t('装飾品'), owned: summary?.decorations,
      total: catalog?.decorations.length, quantity: summary?.decorationTotal },
    { kind: 'fixed_charms', label: t('固定護石'), owned: summary?.fixed,
      total: catalog?.fixed_charms.length, quantity: summary?.fixedTotal },
    { kind: 'appraisal_charms', label: t('鑑定護石'), owned: profile.appraisal_charms.length,
      total: undefined, quantity: summary?.appraisalTotal },
  ] as const

  return (
    <nav className="category-nav" aria-label={t('所持品カテゴリ')}>
      {groups.map(({ kind, label, owned, total, quantity }) => (
        <button key={kind} type="button" aria-current={category === kind ? 'page' : undefined}
          aria-label={label} aria-describedby={`count-${kind}`} onClick={() => onChange(kind)}>
          <span className="category-label"><ItemSymbol kind={kind} />{label}</span>
          <span id={`count-${kind}`} className="category-count">
            <strong>{owned ?? '—'}</strong>
            {kind === 'appraisal_charms' ? t('個体') : <> / {total ?? '—'}<span className="count-unit">{t(' 種類')}</span></>}
            <span className="category-total">{t('合計 {0}個', quantity ?? '—')}</span>
          </span>
        </button>
      ))}
    </nav>
  )
}
