import { useMemo, useState } from 'react'
import { validateAppraisalCharm } from '../domain'
import type { AppraisalCharm, CheckerCatalog, SkillLevel, Slot } from '../domain'
import { equivalentCount } from '../domain/comparison'
import { appraisalChoices, appraisalTemplate, readQuantity, slotText } from '../ui/selectors'
import { Modal } from './Modal'
import { useLocale } from '../i18n/context'

type Props = {
  catalog: CheckerCatalog
  initial: AppraisalCharm
  saved: AppraisalCharm[]
  title: string
  stale: boolean
  onClose: () => void
  onSave: (value: AppraisalCharm) => void
}

export function AppraisalEditor({ catalog, initial, saved, title, stale, onClose, onSave }: Props) {
  const { locale, t } = useLocale()
  const [draft, setDraft] = useState(initial)
  const [quantity, setQuantity] = useState(String(initial.quantity))
  const count = readQuantity(quantity)
  const quantityValid = count !== null && count > 0
  const validation = useMemo(() => validateAppraisalCharm(draft, catalog), [draft, catalog])
  const valid = validation.status === 'valid'
  const duplicates = valid ? equivalentCount(draft, saved) : 0
  const skills = useMemo(() => appraisalChoices(catalog, locale), [catalog, locale])
  const selected = new Set(draft.skills.map((skill) => skill.skill_id))
  const nextSkill = skills.find((skill) => !selected.has(skill.id))
  const armorCount = draft.slots.filter((slot) => slot.kind === 'armor').length
  const weaponCount = draft.slots.length - armorCount
  const hasRules = catalog.appraisal_charm_patterns.length > 0

  function updateSkill(index: number, skill: SkillLevel) {
    setDraft({ ...draft, skills: draft.skills.map((item, i) => i === index ? skill : item) })
  }

  function updateSlot(index: number, slot: Slot) {
    setDraft({ ...draft, slots: draft.slots.map((item, i) => i === index ? slot : item) })
  }

  function addSlot() {
    const slots: Slot[] = armorCount < 3
      ? [...draft.slots, { kind: 'armor', level: 1 }]
      : [{ kind: 'weapon', level: 1 }, ...draft.slots]
    setDraft({ ...draft, slots })
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(event) => {
        event.preventDefault()
        if (valid && quantityValid && !stale) onSave({ ...draft, quantity: count })
      }}>
        <p className="muted">{t('ゲーム内の表示に合わせて能力を入力してください。スキル・レベル・スロットの組合せを実カタログの鑑定ルールで検証します。')}</p>
        {stale && <p className="notice error" role="alert">
          {t('編集中に所持情報が更新されました。変更を控え、この画面を閉じて最新の内容から編集し直してください。')}
        </p>}
        <label>{t('ルールから入力を開始')}
          <select value="" disabled={!hasRules}
            onChange={(event) => setDraft(appraisalTemplate(catalog, event.target.value, draft))}>
            <option value="">{t('パターンを選択（任意）')}</option>
            {catalog.appraisal_charm_patterns.map((pattern) => (
              <option key={pattern.pattern_id} value={pattern.pattern_id}>
                RARE {pattern.rarity} · {t('スキル{0}個', pattern.skill_group_ids.length)} · {slotText(pattern.slots, locale)} · {pattern.pattern_id}
              </option>
            ))}
          </select>
        </label>
        <div className="form-pair">
          <label>{t('表示ラベル（任意）')}
            <input maxLength={200} value={draft.label ?? ''}
              onChange={(event) => setDraft({ ...draft, label: event.target.value })} placeholder={t('例：普段使いの護石')} />
          </label>
          <label>{t('レア度')}
            <input type="number" min="1" step="1" value={draft.rarity || ''}
              onChange={(event) => setDraft({ ...draft, rarity: Number(event.target.value) })} />
          </label>
        </div>
        <fieldset>
          <legend>{t('スキル')}</legend>
          {draft.skills.map((skill, index) => {
            const current = skills.find((entry) => entry.id === skill.skill_id)
            const levels = current?.levels ?? []
            return (
              <div className="ability-row" key={index}>
                <label>{t('スキル ')}{index + 1}
                  <select value={skill.skill_id} onChange={(event) => {
                    const choice = skills.find((entry) => entry.id === event.target.value)
                    if (choice) updateSkill(index, {
                      skill_id: choice.id, level: choice.levels.includes(skill.level) ? skill.level : choice.levels[0]!,
                    })
                  }}>
                    {!current && <option value={skill.skill_id}>{skill.skill_id}{t('（現在の値）')}</option>}
                    {skills.map((entry) => <option key={entry.id} value={entry.id}
                      disabled={entry.id !== skill.skill_id && selected.has(entry.id)}>{entry.name}</option>)}
                  </select>
                </label>
                <label>{t('レベル ')}{index + 1}
                  <select value={skill.level}
                    onChange={(event) => updateSkill(index, { ...skill, level: Number(event.target.value) })}>
                    {!levels.includes(skill.level) && <option value={skill.level}>{skill.level}{t('（現在の値）')}</option>}
                    {levels.map((level) => <option key={level} value={level}>{level}</option>)}
                  </select>
                </label>
                <button type="button" aria-label={t('スキル {0} を削除', index + 1)}
                  onClick={() => setDraft({ ...draft, skills: draft.skills.filter((_, i) => i !== index) })}>
                  {t('削除')}
                </button>
              </div>
            )
          })}
          <button type="button" className="text-button" disabled={!nextSkill || draft.skills.length >= 3}
            onClick={() => {
              if (nextSkill) setDraft({ ...draft, skills: [
                ...draft.skills, { skill_id: nextSkill.id, level: nextSkill.levels[0]! },
              ] })
            }}>{t('＋ スキルを追加')}</button>
        </fieldset>
        <fieldset>
          <legend>{t('スロット（ゲーム内の表示順）')}</legend>
          {!draft.slots.length && <p className="muted">{t('スロットなし')}</p>}
          {draft.slots.map((slot, index) => (
            <div className="ability-row" key={index}>
              <label>{t('スロット ')}{index + 1}{t(' の種類')}
                <select value={slot.kind} onChange={(event) => updateSlot(index, { ...slot, kind: event.target.value as Slot['kind'] })}>
                  <option value="weapon" disabled={index > 0}>{t('武器')}</option>
                  <option value="armor" disabled={armorCount >= 3 && slot.kind !== 'armor'}>{t('防具')}</option>
                </select>
              </label>
              <label>{t('スロット ')}{index + 1}{t(' のレベル')}
                <select value={slot.level} onChange={(event) => updateSlot(index, { ...slot, level: Number(event.target.value) })}>
                  {![1, 2, 3].includes(slot.level) && <option value={slot.level}>{slot.level}{t('（現在の値）')}</option>}
                  {[1, 2, 3].map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
              </label>
              <button type="button" aria-label={t('スロット {0} を削除', index + 1)}
                onClick={() => setDraft({ ...draft, slots: draft.slots.filter((_, i) => i !== index) })}>
                {t('削除')}
              </button>
            </div>
          ))}
          <button type="button" className="text-button" disabled={draft.slots.length >= 4 || (armorCount >= 3 && weaponCount > 0)}
            onClick={addSlot}>{t('＋ スロットを追加')}</button>
        </fieldset>
        <label>{t('所持数')}
          <input type="text" inputMode="numeric" value={quantity} onChange={(event) => setQuantity(event.target.value)}
            aria-invalid={!quantityValid} aria-describedby={!quantityValid ? 'charm-quantity-error' : undefined} />
        </label>
        {!quantityValid && <p className="field-error" id="charm-quantity-error">{t('1以上の安全な整数を入力してください。')}</p>}
        <div className={`notice ${valid ? 'success' : 'warning'}`} role="status">
          {!hasRules ? t('鑑定護石ルールが未取得です。')
            : !draft.skills.length ? t('パターンを選ぶか、スキルを追加してください。')
            : <>
              <strong>{valid ? t('登録可能な能力です')
                : validation.status === 'unverifiable' ? t('現在のカタログでは検証できません')
                : t('能力の組合せを確認してください')}</strong>
              {validation.issues.length > 0 && <ul>{validation.issues.map((issue) =>
                <li key={issue}>{issue.startsWith('ValidationError:')
                  ? t('スキルの重複や未入力、レベル・レア度・スロットの数値を確認してください。') : t(issue)}</li>)}</ul>}
              {validation.matching_pattern_ids.length > 1 && (
                <p>{validation.matching_pattern_ids.length}{t('件のパターンに一致しています。複数一致も登録できます。')}</p>
              )}
              {duplicates > 0 && <p>{t('同じ性能の護石がすでに{0}個体あります。別の個体として保存できます。', duplicates)}</p>}
            </>}
        </div>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>{t('キャンセル')}</button>
          <button type="submit" className="primary" disabled={!valid || !quantityValid || stale}>{t('この護石を保存')}</button>
        </div>
      </form>
    </Modal>
  )
}
