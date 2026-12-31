import type { AppraisalCharm, CheckerCatalog, InventoryProfile } from '../domain'
import type { Locale } from '../i18n/locale'
import { translate } from '../i18n/messages'

export type InventoryKind = 'decorations' | 'fixed_charms' | 'appraisal_charms'
export type OwnershipFilter = 'all' | 'owned' | 'missing' | 'unchecked' | 'zero'
export type SortOrder = 'name' | 'catalog' | 'quantity' | 'slot'
export interface Filters {
  query: string
  ownership: OwnershipFilter
  kind: string
  level: string
  order: SortOrder
}
export const emptyFilters: Filters = { query: '', ownership: 'all', kind: '', level: '', order: 'name' }
type SkillLevel = { skill_id: string; level: number }

export function itemName(name: string | null | undefined, id: string) { return name || id }

export function readQuantity(input: string): number | null {
  const digits = input.replace(/[０-９]/g, (digit) => String.fromCharCode(digit.charCodeAt(0) - 0xfee0))
  return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits)) ? Number(digits) : null
}

const skillNames = new WeakMap<CheckerCatalog, Map<string, string | null>>()
export function skillText(skills: SkillLevel[], catalog: CheckerCatalog) {
  let names = skillNames.get(catalog)
  if (!names) {
    names = new Map(catalog.skills.map((skill) => [skill.skill_id, skill.display_name]))
    skillNames.set(catalog, names)
  }
  return skills.map((skill) => `${itemName(names.get(skill.skill_id), skill.skill_id)} Lv${skill.level}`).join(' / ')
}

export function slotText(slots: { kind: string; level: number }[], locale: Locale = 'ja') {
  return slots.length ? slots.map((slot) => `${translate(locale, slot.kind === 'weapon' ? '武器' : '防具')} ${slot.level}`).join(' / ') : translate(locale, 'スロットなし')
}

export function quantityFor(profile: InventoryProfile, category: 'decorations' | 'fixed_charms', id: string) {
  if (category === 'decorations') return profile.decorations.find((entry) => entry.decoration_id === id)?.quantity ?? 0
  return profile.fixed_charms.find((entry) => entry.equipment_id === id)?.quantity ?? 0
}

export function changeQuantity(profile: InventoryProfile, category: 'decorations' | 'fixed_charms', id: string, quantity: number): InventoryProfile {
  if (!Number.isSafeInteger(quantity) || quantity < 0) return profile
  if (category === 'decorations') return { ...profile, decorations: [...profile.decorations.filter((entry) => entry.decoration_id !== id), ...(quantity ? [{ decoration_id: id, quantity }] : [])] }
  return { ...profile, fixed_charms: [...profile.fixed_charms.filter((entry) => entry.equipment_id !== id), ...(quantity ? [{ equipment_id: id, quantity }] : [])] }
}

function searchable(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[ァ-ヶ]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 96))
}

function queryMatcher(query: string, catalog: CheckerCatalog, alternate?: CheckerCatalog | null) {
  const words = searchable(query).trim().split(/\s+/)
  return (id: string, name: string | null | undefined, alias: string | null | undefined, skills: SkillLevel[]) => {
    if (!words[0]) return true
    const text = searchable([name, alias, id, skillText(skills, catalog),
      alternate ? skillText(skills, alternate) : ''].join(' '))
    return words.every((word) => text.includes(word))
  }
}

function matchesOwnership(ownership: OwnershipFilter, quantity: number, zero = false) {
  switch (ownership) {
    case 'owned': return quantity > 0
    case 'missing': return quantity === 0
    case 'zero': return quantity === 0 && zero
    case 'unchecked': return quantity === 0 && !zero
    case 'all': return true
  }
}

type CatalogItem = CheckerCatalog['decorations'][number] | CheckerCatalog['fixed_charms'][number]
const collator = new Intl.Collator('ja', { numeric: true })
function sortItems<T extends CatalogItem>(items: T[], order: SortOrder, quantities: Map<string, number>) {
  if (order === 'catalog') return items
  const id = (item: T) => 'decoration_id' in item ? item.decoration_id : item.equipment_id
  const level = (item: T) => 'required_slot' in item ? item.required_slot.level : Math.max(0, ...item.slots.map((slot) => slot.level))
  return items.sort((a, b) => {
    const key = order === 'slot' ? level(b) - level(a)
      : order === 'quantity' ? (quantities.get(id(b)) ?? 0) - (quantities.get(id(a)) ?? 0) : 0
    return key || collator.compare(itemName(a.display_name, id(a)), itemName(b.display_name, id(b))) ||
      collator.compare(id(a), id(b))
  })
}

export function filterDecorations(
  catalog: CheckerCatalog, profile: InventoryProfile, filters: Filters,
  alternate?: CheckerCatalog | null, zeros: ReadonlySet<string> = new Set(),
) {
  const matches = queryMatcher(filters.query, catalog, alternate)
  const aliases = new Map(alternate?.decorations.map((entry) => [entry.decoration_id, entry.display_name]))
  const quantities = new Map(profile.decorations.map((entry) => [entry.decoration_id, entry.quantity]))
  const items = catalog.decorations.filter((item) =>
    (!filters.kind || item.required_slot.kind === filters.kind) &&
    (!filters.level || item.required_slot.level === Number(filters.level)) &&
    matchesOwnership(filters.ownership, quantities.get(item.decoration_id) ?? 0, zeros.has(item.decoration_id)) &&
    matches(item.decoration_id, item.display_name, aliases.get(item.decoration_id), item.skills))
  return sortItems(items, filters.order, quantities)
}

export function filterFixedCharms(catalog: CheckerCatalog, profile: InventoryProfile, filters: Filters, alternate?: CheckerCatalog | null) {
  const matches = queryMatcher(filters.query, catalog, alternate)
  const aliases = new Map(alternate?.fixed_charms.map((entry) => [entry.equipment_id, entry.display_name]))
  const quantities = new Map(profile.fixed_charms.map((entry) => [entry.equipment_id, entry.quantity]))
  const items = catalog.fixed_charms.filter((item) =>
    (!filters.kind || (filters.kind === 'with' ? item.slots.length > 0 : item.slots.length === 0)) &&
    matchesOwnership(filters.ownership, quantities.get(item.equipment_id) ?? 0) &&
    matches(item.equipment_id, item.display_name, aliases.get(item.equipment_id), item.skills))
  return sortItems(items, filters.order, quantities)
}

export function filterAppraisals(catalog: CheckerCatalog, profile: InventoryProfile, query: string, alternate?: CheckerCatalog | null) {
  const matches = queryMatcher(query, catalog, alternate)
  return profile.appraisal_charms.filter((item) => matches(item.instance_id, item.label, null, item.skills))
}
export function inventorySummary(catalog: CheckerCatalog, profile: InventoryProfile) {
  const jewels = new Set(profile.decorations.filter((row) => row.quantity > 0).map((row) => row.decoration_id))
  const charms = new Set(profile.fixed_charms.filter((row) => row.quantity > 0).map((row) => row.equipment_id))
  const count = (items: { quantity: number }[]) =>
    items.reduce((sum, item) => sum + BigInt(item.quantity), 0n).toString()
  return {
    decorations: catalog.decorations.filter((item) => jewels.has(item.decoration_id)).length,
    fixed: catalog.fixed_charms.filter((item) => charms.has(item.equipment_id)).length,
    decorationTotal: count(profile.decorations),
    fixedTotal: count(profile.fixed_charms),
    appraisalTotal: count(profile.appraisal_charms),
  }
}

export function orphanDescriptions(catalog: CheckerCatalog, profile: InventoryProfile) {
  const jewels = new Set(catalog.decorations.map((item) => item.decoration_id))
  const charms = new Set(catalog.fixed_charms.map((item) => item.equipment_id))
  return [
    ...profile.decorations.filter((item) => !jewels.has(item.decoration_id))
      .map((item) => `装飾品 ${item.decoration_id} (${item.quantity}個)`),
    ...profile.fixed_charms.filter((item) => !charms.has(item.equipment_id))
      .map((item) => `固定護石 ${item.equipment_id} (${item.quantity}個)`),
  ]
}
// Limit the picker to possible rolls. Full pattern validation still runs before saving.
export function appraisalChoices(catalog: CheckerCatalog, locale: Locale) {
  const used = new Set(catalog.appraisal_charm_patterns.flatMap((pattern) => pattern.skill_group_ids))
  const levels = new Map<string, Set<number>>()
  for (const group of catalog.appraisal_charm_skill_groups) {
    if (!used.has(group.group_id)) continue
    for (const { skill_id, level } of group.skills) {
      const options = levels.get(skill_id) ?? new Set()
      options.add(level)
      levels.set(skill_id, options)
    }
  }
  const names = new Intl.Collator(locale, { numeric: true })
  return catalog.skills.filter((skill) => levels.has(skill.skill_id))
    .map((skill) => ({
      id: skill.skill_id,
      name: itemName(skill.display_name, skill.skill_id),
      levels: [...levels.get(skill.skill_id)!].sort((a, b) => a - b),
    }))
    .sort((a, b) => names.compare(a.name, b.name))
}

export function appraisalTemplate(catalog: CheckerCatalog, patternId: string, draft: AppraisalCharm): AppraisalCharm {
  const pattern = catalog.appraisal_charm_patterns.find((item) => item.pattern_id === patternId)
  if (!pattern) return draft
  const selected: SkillLevel[] = []
  const groups = pattern.skill_group_ids.map((id) => catalog.appraisal_charm_skill_groups.find((item) => item.group_id === id)?.skills ?? [])
  function choose(index: number): boolean {
    if (index === groups.length) return true
    for (const skill of groups[index] ?? []) {
      if (selected.some((entry) => entry.skill_id === skill.skill_id)) continue
      selected.push({ ...skill })
      if (choose(index + 1)) return true
      selected.pop()
    }
    return false
  }
  choose(0)
  return { ...draft, rarity: pattern.rarity, slots: pattern.slots.map((slot) => ({ ...slot })), skills: selected }
}
