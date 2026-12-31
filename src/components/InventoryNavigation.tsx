import type { CheckerCatalog, InventoryProfile } from '../domain'
import { useLocale } from '../i18n/context'
import { countUnit } from '../i18n/messages'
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

export function SiteHeader({ catalog }: { catalog: CheckerCatalog | null }) {
  const { t, locale, setLocale } = useLocale()
  const { simulator } = serviceRoutes()
  return (
    <header className="site-header">
      <div className="header-content">
        <p className="eyebrow">{t('所持品管理')}</p>
        <h1>{t('MHWILDS 所持品チェッカー')}</h1>
        <div className="field language-control">
          <label htmlFor="ui-locale">言語 / Language</label>
          <select id="ui-locale" value={locale}
            onChange={(event) => setLocale(event.currentTarget.value === 'en' ? 'en' : 'ja')}>
            <option value="ja" lang="ja">日本語</option>
            <option value="en" lang="en">English</option>
          </select>
        </div>
        <nav aria-label={t('サービス')}>
          <a href={simulator}>{t('スキルシミュレーターへ')}</a>
          {catalog && <a href="#inventory-list">{t('一覧へ')}</a>}
        </nav>
        <ul className="lead">
          <li>{t('所持数はこのブラウザに自動保存')}</li>
          <li>{t('シミュレーターで「所持品を考慮する」を選ぶと、手持ちの範囲で検索できます')}</li>
        </ul>
        {catalog && (
          <p className="catalog-counts">
            <span className="visually-hidden">{t('カタログの収録数')}</span>
            <span>{t('装飾品')} {catalog.decorations.length}</span>
            {' / '}<span>{t('固定護石')} {catalog.fixed_charms.length}</span>
            {' / '}<span>{t('鑑定パターン')} {catalog.appraisal_charm_patterns.length}</span>
          </p>
        )}
      </div>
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
  const { t, locale } = useLocale()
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
          aria-label={label} aria-describedby={`count-${kind} total-${kind}`} onClick={() => onChange(kind)}>
          <span className="category-label"><ItemSymbol kind={kind} />{label}</span>
          <span className="category-count">
            <span id={`count-${kind}`} className="category-owned">
              <strong>{owned ?? '—'}</strong>
              {kind === 'appraisal_charms' ? countUnit(locale, '個体', owned)
                : <> / {total ?? '—'}<span className="count-unit">{countUnit(locale, '種類', total)}</span></>}
            </span>
            <span id={`total-${kind}`} className="category-total">{t('合計 {0}個', quantity ?? '—')}</span>
          </span>
        </button>
      ))}
    </nav>
  )
}
