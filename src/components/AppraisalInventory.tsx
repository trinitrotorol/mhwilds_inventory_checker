import { useLayoutEffect, useRef, useState } from 'react'
import { useInventoryPage } from '../ui/useInventoryPage'
import { ListCount, PageNavigation, PageSize } from './ListControls'
import { countUnit } from '../i18n/messages'
import type { AppraisalCharm, CheckerCatalog, InventoryProfile, ProfileIssues } from '../domain'
import { indexAppraisals } from '../domain/comparison'
import { useLocale } from '../i18n/context'
import { filterAppraisals, skillText, slotText } from '../ui/selectors'
import { Modal } from './Modal'

type Props = {
  catalog: CheckerCatalog
  alternate: CheckerCatalog | null
  profile: InventoryProfile
  favorites: string[]
  issues: ProfileIssues['appraisal_charms']
  disabled: boolean
  query: string
  onQuery: (value: string) => void
  onEdit: (charm?: AppraisalCharm, clone?: boolean) => void
  onDelete: (charm: AppraisalCharm) => void
  onFavorite: (id: string, enabled: boolean) => void
}

function CharmDetails({ item, catalog }: { item: AppraisalCharm, catalog: CheckerCatalog }) {
  const { locale } = useLocale()
  return (
    <div className="item-details">
      <h4>{item.label || item.instance_id}</h4>
      <p className="item-skills">{skillText(item.skills, catalog)}</p>
      <div className="item-meta">
        <span className="badge">RARE {item.rarity}</span>
        <span className="badge">{slotText(item.slots, locale)}</span>
        <span>{item.quantity}{countUnit(locale, '個', item.quantity)}</span>
        {item.label && <span className="item-id">{item.instance_id}</span>}
      </div>
    </div>
  )
}

export function AppraisalInventory(props: Props) {
  const { t } = useLocale()
  const { profile, catalog, onEdit, disabled, query, onQuery, alternate } = props
  const [filter, setFilter] = useState('all')
  const [targetId, setTargetId] = useState<string | null>(null)
  const issues = new Map(props.issues.map((entry) => [entry.instance_id, entry.validation.status]))
  const favorites = new Set(props.favorites)
  const { compare, duplicates } = indexAppraisals(profile.appraisal_charms, new Set(issues.keys()))
  const result = targetId ? compare(targetId) : null
  const items = filterAppraisals(catalog, profile, query, alternate).filter((item) => {
    if (filter === 'favorites') return favorites.has(item.instance_id)
    if (filter === 'duplicates') return duplicates.has(item.instance_id)
    if (filter === 'issues') return issues.has(item.instance_id)
    return true
  })

  const { page, heading } = useInventoryPage(items.length)
  const search = useRef<HTMLInputElement>(null)
  const rows = useRef<HTMLDivElement>(null)
  const focusAfterFavorite = useRef<number | null>(null)
  useLayoutEffect(() => {
    const index = focusAfterFavorite.current
    focusAfterFavorite.current = null
    if (index === null || document.activeElement !== document.body) return
    const buttons = rows.current?.querySelectorAll<HTMLButtonElement>('.favorite:enabled')
    const next = buttons?.[index - page.start] ?? buttons?.[buttons.length - 1] ?? heading.current
    next?.focus()
  })

  return (
    <>
      <div className="top-fields">
        <label className="search-field">{t('鑑定護石を検索')}
          <input ref={search} type="search" value={query} placeholder={t('ラベル・個体ID・スキル名')}
            onChange={(event) => { page.first(); onQuery(event.target.value) }} />
        </label>
        <PageSize page={page} />
      </div>
      <div className="appraisal-filter">
        <label>{t('表示する護石')}
          <select value={filter} onChange={(event) => { page.first(); setFilter(event.target.value) }}>
            <option value="all">{t('すべて')}</option>
            <option value="favorites">{t('お気に入り')}</option>
            <option value="duplicates">{t('同じ性能の護石')}</option>
            <option value="issues">{t('要確認')}</option>
          </select>
        </label>
        <button className="primary" disabled={disabled} onClick={() => onEdit()}>{t('＋ 鑑定護石を登録')}</button>
      </div>
      <div className="list-meta">
        <h3 id="inventory-list" tabIndex={-1} ref={heading}>{t('鑑定護石')}</h3>
        <ListCount page={page} matched={items.length} total={profile.appraisal_charms.length} unit="個体" />
      </div>
      <div className="item-list" ref={rows}>
        {items.slice(page.start, page.end).map((item, index) => {
          const name = item.label || item.instance_id
          const issue = issues.get(item.instance_id)
          const favorite = favorites.has(item.instance_id)
          return (
            <article className="inventory-row appraisal-row" key={item.instance_id}>
              <button className="favorite" type="button" aria-pressed={favorite}
                aria-label={t('{0}のお気に入り', name)} disabled={disabled}
                onClick={(event) => {
                  if (filter === 'favorites' && event.currentTarget === document.activeElement) {
                    focusAfterFavorite.current = page.start + index
                  }
                  props.onFavorite(item.instance_id, !favorite)
                }}>
                <span aria-hidden="true">{favorite ? '★' : '☆'}</span>
              </button>
              <div>
                <CharmDetails item={item} catalog={catalog} />
                {duplicates.has(item.instance_id) && <span className="duplicate-label">{t('同じ性能の護石あり')}</span>}
                {issue && <p className="field-error">
                  {t(issue === 'unverifiable' ? '検証不能：現在の検索に適用できません。登録内容は保持しています。' : '能力不一致：現在のルールでは検索に適用できません。')}
                </p>}
              </div>
              <div className="row-actions">
                <button disabled={Boolean(issue)} aria-label={t('{0}の性能を比較', name)}
                  onClick={() => setTargetId(item.instance_id)}>{t('比較')}</button>
                <button disabled={disabled} aria-label={t('{0}を編集', name)} onClick={() => onEdit(item)}>{t('編集')}</button>
                <button disabled={disabled} aria-label={t('{0}を複製', name)} onClick={() => onEdit(item, true)}>{t('複製')}</button>
                <button disabled={disabled} className="text-button danger" aria-label={t('{0}を削除', name)}
                  onClick={() => props.onDelete(item)}>{t('削除')}</button>
              </div>
            </article>
          )
        })}
      </div>
      {!items.length && (
        <div className="empty-state">
          {profile.appraisal_charms.length ? (
            <>
              <p>{t('条件に一致する鑑定護石はありません。')}</p>
              <button type="button" onClick={() => {
                page.first()
                setFilter('all')
                onQuery('')
                search.current?.focus()
              }}>{t('絞り込みを解除')}</button>
            </>
          ) : t('鑑定護石はまだ登録されていません。ゲーム内で確認した能力を登録してください。')}
        </div>
      )}
      <PageNavigation page={page} />
      {targetId && (
        <Modal title={t('鑑定護石の比較')} onClose={() => setTargetId(null)}>
          {!result ? <p role="alert">{t('選択した護石を確認できません。閉じて選び直してください。')}</p> : (
            <div className="charm-compare">
              <h3>{t('比較元')}</h3>
              <CharmDetails item={result.target} catalog={catalog} />
              <p className="muted">{t('検証済みの全個体を比較します。レア度と個数は判定に含めません。')}</p>
              <h3>{t('同じ性能の護石')} ({result.equivalent.length})</h3>
              {result.equivalent.map((item) => <CharmDetails item={item} key={item.instance_id} catalog={catalog} />)}
              <h3>{t('上位候補')} ({result.stronger.length})</h3>
              <p className="muted">
                {t('すべてのスキルと同種の各スロットを同等以上で備え、少なくとも1点が上回る個体です。自動削除は行いません。')}
              </p>
              {result.stronger.map((item) => <CharmDetails item={item} key={item.instance_id} catalog={catalog} />)}
              {!result.equivalent.length && !result.stronger.length && <p>{t('同じ性能の護石や上位候補はありません。')}</p>}
            </div>
          )}
        </Modal>
      )}
    </>
  )
}
