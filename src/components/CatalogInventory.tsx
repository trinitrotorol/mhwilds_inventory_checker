import { useState } from 'react'
import { ItemSymbol } from './InventoryNavigation'
import type { CheckerCatalog, InventoryProfile } from '../domain'
import { useLocale } from '../i18n/context'
import { emptyFilters, filterDecorations, filterFixedCharms, itemName, skillText, slotText } from '../ui/selectors'
import type { Filters } from '../ui/selectors'
import { QuantityEditor } from './QuantityEditor'

type FilterProps = {
  category: 'decorations' | 'fixed_charms'
  filters: Filters
  onFilter: (filters: Filters) => void
}

function FilterBar({ category, filters, onFilter, levels }: FilterProps & { levels: number[] }) {
  const { t } = useLocale()
  const decorations = category === 'decorations'
  const [expanded, setExpanded] = useState(false)
  const active = [filters.ownership !== 'all', filters.kind, filters.level, filters.order !== 'name'].filter(Boolean).length
  const change = (patch: Partial<Filters>) => onFilter({ ...filters, ...patch })
  return (
    <div className="filter-bar catalog-filters">
      <label className="search-field">{t('名称・ID・スキルで検索')}
        <input type="search" placeholder={t('例：攻撃、達人、スキル名')} value={filters.query}
          onChange={(event) => change({ query: event.target.value })} />
      </label>
      <button type="button" className="filter-toggle" aria-controls="catalog-options"
        aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M2 6h4m4 0h8M2 14h8m4 0h4" /><circle cx="8" cy="6" r="2" /><circle cx="12" cy="14" r="2" />
        </svg>
        {t('絞り込み')}{active ? ` (${active})` : ''}
      </button>
      <div className="filter-options" id="catalog-options" data-open={expanded}>
        <label>{t('所持状態')}
          <select value={filters.ownership}
            onChange={(event) => change({ ownership: event.target.value as Filters['ownership'] })}>
            <option value="all">{t('すべて')}</option>
            <option value="owned">{t('所持')}</option>
            <option value="missing">{t(decorations ? '未所持・未確認' : '未所持')}</option>
            {decorations && <option value="zero">{t('未所持（確認済み）')}</option>}
            {decorations && <option value="unchecked">{t('未確認')}</option>}
          </select>
        </label>
        <label>{t(decorations ? '装飾品の種類' : 'スロット')}
          <select value={filters.kind} onChange={(event) => change({ kind: event.target.value })}>
            <option value="">{t('すべて')}</option>
            {decorations
              ? <><option value="weapon">{t('武器')}</option><option value="armor">{t('防具')}</option></>
              : <><option value="with">{t('スロットあり')}</option><option value="without">{t('スロットなし')}</option></>}
          </select>
        </label>
        {decorations && (
          <label>{t('スロットレベル')}
            <select value={filters.level} onChange={(event) => change({ level: event.target.value })}>
              <option value="">{t('すべて')}</option>
              {levels.map((level) => <option key={level} value={level}>{level}</option>)}
            </select>
          </label>
        )}
        <label>{t('並び順')}
          <select value={filters.order} onChange={(event) => change({ order: event.target.value as Filters['order'] })}>
            <option value="name">{t('名前順')}</option>
            <option value="catalog">{t('カタログ掲載順')}</option>
            <option value="quantity">{t('所持数が多い順')}</option>
            <option value="slot">{t('スロットが大きい順')}</option>
          </select>
        </label>
      </div>
    </div>
  )
}

type Props = FilterProps & {
  catalog: CheckerCatalog
  alternate: CheckerCatalog | null
  profile: InventoryProfile
  zeroIds: string[]
  revision: number
  disabled: boolean
  onQuantity: (id: string, value: number | null, delta: boolean, revision?: number) => boolean
  undo: (() => void) | null
}

export function CatalogInventory(props: Props) {
  const { t, locale } = useLocale()
  const { category, filters, catalog, profile, alternate, revision, disabled, onQuantity, undo } = props
  const decorations = category === 'decorations'
  const zeros = new Set(props.zeroIds)
  const rows = decorations
    ? filterDecorations(catalog, profile, filters, alternate, zeros)
    : filterFixedCharms(catalog, profile, filters, alternate)
  const levels = [...new Set(catalog.decorations.map((row) => row.required_slot.level))].sort((a, b) => a - b)
  const quantities = new Map(profile[category].map((item) => [
    'decoration_id' in item ? item.decoration_id : item.equipment_id, item.quantity,
  ]))
  const unchecked = decorations
    ? catalog.decorations.filter(({ decoration_id: id }) => !quantities.has(id) && !zeros.has(id)).length
    : 0
  return (
    <>
      <FilterBar category={category} filters={filters} onFilter={props.onFilter} levels={levels} />
      <div className="list-meta">
        <h3>{t(decorations ? '装飾品' : '固定護石')}</h3>
        <span role="status">{rows.length} / {catalog[category].length}{t(' 種類')}</span>
        {decorations && <span>{t('未確認 {0}種類', unchecked)}</span>}
        <button type="button" className="undo-quantity" disabled={disabled || !undo}
          onClick={() => undo?.()}>{t('直前の入力を戻す')}</button>
      </div>
      <p className="list-tip">
        {t(decorations
          ? '未確認は所持数を入力していない装飾品です。検索では0個として扱います。'
          : '作成した段階の護石に所持数を入力します。別の段階の所持数は変わりません。')}
      </p>
      <div className="item-list">
        {rows.map((item) => {
          const jewel = 'decoration_id' in item
          const id = jewel ? item.decoration_id : item.equipment_id
          const name = itemName(item.display_name, id)
          const quantity = quantities.get(id) ?? 0
          const unknown = jewel && !quantity && !zeros.has(id)
          return (
            <article className="inventory-row" key={id}>
              <div className={`item-symbol ${jewel ? item.required_slot.kind : 'charm'}`} aria-hidden="true">
                <ItemSymbol kind={category} />
              </div>
              <div className="item-details">
                <h4>{name}</h4>
                <p className="item-skills">{skillText(item.skills, catalog)}</p>
                <div className="item-meta">
                  <span className="badge">{slotText(jewel ? [item.required_slot] : item.slots, locale)}</span>
                  <span className={quantity ? 'owned-label' : undefined}>
                    {t(unknown ? '未確認' : !quantity ? '未所持' : jewel ? '所持' : '作成済み')}
                  </span>
                  <span className="item-id">{id}</span>
                </div>
              </div>
              <div className="edit-quantity">
                {jewel && quantity === 0 && (
                  <button type="button" className="text-button" disabled={disabled}
                    aria-label={t(unknown ? '{0}を0個で確認' : '{0}を未確認に戻す', name)}
                    onClick={() => onQuantity(id, unknown ? 0 : null, false, revision)}>
                    {t(unknown ? '0個で確認' : '未確認に戻す')}
                  </button>
                )}
                <QuantityEditor name={name} value={quantity} unchecked={unknown}
                  revision={revision} disabled={disabled}
                  onChange={(value, expected) => onQuantity(id, value, false, expected)}
                  onAdjust={(value) => onQuantity(id, value, true)} />
              </div>
            </article>
          )
        })}
      </div>
      {!rows.length && (
        <div className="empty-state">
          <p>{t(decorations ? '条件に一致する装飾品はありません。検索語や絞り込みを変更してください。' : '条件に一致する固定護石はありません。')}</p>
          <button type="button" onClick={() => props.onFilter(emptyFilters)}>{t('絞り込みを解除')}</button>
        </div>
      )}
    </>
  )
}
