// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { validateAppraisalCharm } from '../domain'
import { syntheticAppraisal, syntheticCatalog } from '../test/domain-fixtures'
import { appraisalTemplate, changeQuantity, emptyFilters, filterDecorations, filterFixedCharms, inventorySummary, orphanDescriptions } from './selectors'
import { syntheticProfile } from '../test/domain-fixtures'

describe('inventory presentation helpers', () => {
  it('matches every query word across kana, width, case, skill names and language aliases', () => {
    const catalog = syntheticCatalog()
    catalog.decorations[0]!.display_name = 'カゼの珠'
    const alternate = syntheticCatalog()
    alternate.skills[0]!.display_name = 'Spring Breeze'
    const find = (query: string) => filterDecorations(catalog, syntheticProfile(), { ...emptyFilters, query }, alternate)
    expect(find('  かぜ　ＢＲＥＥＺＥ test:attack ')).toEqual([catalog.decorations[0]])
    expect(find('ｶｾﾞ　試験攻撃')).toHaveLength(1)
    expect(find('かぜ 試験防御')).toEqual([])
  })

  it('combines ownership, slot and sort without changing the catalog or silently counting unchecked as confirmed', () => {
    const catalog = syntheticCatalog()
    const profile = syntheticProfile()
    const zeros = new Set(['test:defense-jewel'])
    const confirmed = { ...emptyFilters, ownership: 'zero' as const, kind: 'armor', level: '2' }
    expect(filterDecorations(catalog, profile, confirmed)).toEqual([])
    expect(filterDecorations(catalog, profile, confirmed, null, zeros)).toEqual([catalog.decorations[1]])
    expect(filterDecorations(catalog, profile, { ...emptyFilters, ownership: 'unchecked' }, null, zeros)).toEqual([])
    expect(filterDecorations(catalog, profile, { ...emptyFilters, ownership: 'missing' }, null, zeros)).toHaveLength(1)
    expect(filterDecorations(catalog, profile, { ...emptyFilters, order: 'slot' })[0]).toBe(catalog.decorations[1])
    expect(filterDecorations(catalog, profile, { ...emptyFilters, order: 'quantity' })[0]).toBe(catalog.decorations[0])
    expect(filterDecorations(catalog, profile, { ...emptyFilters, order: 'catalog' })).toEqual(syntheticCatalog().decorations)
  })

  it('keeps separate fixed charm IDs and historical items independent of the localized display name', () => {
    const catalog = syntheticCatalog()
    catalog.fixed_charms.push({ ...catalog.fixed_charms[0]!, equipment_id: 'test:tier2', slots: [{ level: 3, kind: 'armor' }] })
    const profile = changeQuantity(syntheticProfile(), 'fixed_charms', 'test:tier2', 4)
    profile.fixed_charms.push({ equipment_id: 'test:legacy', quantity: 1 })
    expect(filterFixedCharms(catalog, profile, { ...emptyFilters, order: 'quantity' })[0]?.equipment_id).toBe('test:tier2')
    expect(filterFixedCharms(catalog, profile, { ...emptyFilters, kind: 'without' })).toEqual([catalog.fixed_charms[0]])
    expect(filterFixedCharms(catalog, profile, { ...emptyFilters, kind: 'with' })).toEqual([catalog.fixed_charms[1]])
    expect(inventorySummary(catalog, profile)).toMatchObject({ fixed: 2, fixedTotal: '8' })
    expect(orphanDescriptions(catalog, profile)).toEqual(['固定護石 test:legacy (1個)'])
    expect(profile.fixed_charms[0]?.quantity).toBe(3)
  })
  it('fills patterns with distinct skills and backtracks overlapping groups instead of summing duplicate choices', () => {
    const catalog = syntheticCatalog()
    catalog.appraisal_charm_skill_groups.push({ group_id: 'only-attack', skills: [{ skill_id: 'test:attack', level: 1 }] })
    catalog.appraisal_charm_patterns[0]!.skill_group_ids = ['test:group', 'only-attack']
    const charm = appraisalTemplate(catalog, 'test:pattern', syntheticAppraisal())
    expect(charm.skills).toEqual([{ skill_id: 'test:defense', level: 1 }, { skill_id: 'test:attack', level: 1 }])
    expect(validateAppraisalCharm(charm, catalog).status).toBe('valid')
  })

  it('keeps unrelated inventory and exact aggregate counts beyond a single safe integer', () => {
    const profile = changeQuantity(syntheticProfile(), 'decorations', 'test:attack-jewel', Number.MAX_SAFE_INTEGER)
    profile.decorations.push({ decoration_id: 'test:defense-jewel', quantity: Number.MAX_SAFE_INTEGER })
    expect(profile.fixed_charms).toEqual(syntheticProfile().fixed_charms)
    expect(inventorySummary(syntheticCatalog(), profile).decorationTotal).toBe('18014398509481982')
  })
})
