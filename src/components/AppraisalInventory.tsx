import { useState } from 'react'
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
  const { locale, t } = useLocale()
  return (
    <div className="item-details">
      <h4>{item.label || item.instance_id}</h4>
      <p className="item-skills">{skillText(item.skills, catalog)}</p>
      <div className="item-meta">
        <span className="badge">RARE {item.rarity}</span>
        <span className="badge">{slotText(item.slots, locale)}</span>
        <span>{item.quantity}{t('個')}</span>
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

  return (
    <>
      <div className="filter-bar">
        <label className="search-field">{t('鑑定護石を検索')}
          <input type="search" value={query} placeholder={t('ラベル・個体ID・スキル名')}
            onChange={(event) => onQuery(event.target.value)} />
        </label>
        <label>{t('表示する護石')}
          <select value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">{t('すべて')}</option>
            <option value="favorites">{t('お気に入り')}</option>
            <option value="duplicates">{t('同じ性能の護石')}</option>
            <option value="issues">{t('要確認')}</option>
          </select>
        </label>
        <button className="primary" disabled={disabled} onClick={() => onEdit()}>{t('＋ 鑑定護石を登録')}</button>
      </div>
      <div className="list-meta">
        <h3>{t('鑑定護石')}</h3>
        <span role="status">{items.length} / {profile.appraisal_charms.length}{t(' 個体')}</span>
      </div>
      <div className="item-list">
        {items.map((item) => {
          const name = item.label || item.instance_id
          const issue = issues.get(item.instance_id)
          const favorite = favorites.has(item.instance_id)
          return (
            <article className="inventory-row appraisal-row" key={item.instance_id}>
              <button className="favorite" type="button" aria-pressed={favorite}
                aria-label={t('{0}のお気に入り', name)} disabled={disabled}
                onClick={() => props.onFavorite(item.instance_id, !favorite)}>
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
              <button type="button" onClick={() => { setFilter('all'); onQuery('') }}>{t('絞り込みを解除')}</button>
            </>
          ) : t('鑑定護石はまだ登録されていません。ゲーム内で確認した能力を登録してください。')}
        </div>
      )}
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
