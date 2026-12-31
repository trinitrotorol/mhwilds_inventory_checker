// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { exportProfile, normalizeProfile, toSearchInventory } from './index'
import { emptyMarks, exportCheckerBackup, markedProfile, marksFor, parseMarks, previewCheckerImport, withMark } from './marks'
import { syntheticCatalog, syntheticProfile } from '../test/domain-fixtures'

const marks = { zero_decorations: ['test:defense-jewel'], favorites: ['test:instance'] }

describe('checker-only confirmations and favorites', () => {
  it('round trips a full backup, keeping anonymous search and ordinary v1 backups independent', () => {
    const profile = syntheticProfile()
    const base = exportProfile(profile)
    const raw = exportCheckerBackup(profile, marks)
    const preview = previewCheckerImport(raw, profile, emptyMarks(), syntheticCatalog())
    expect(preview.extended).toBe(true)
    expect(preview.importedMarks).toEqual(marks)
    expect(preview.markChanges).toEqual({ merge: 2, replace: 2 })
    expect(preview.mergedMarks).toEqual(marks)
    expect(exportProfile(preview.replace)).toBe(base)
    expect(exportCheckerBackup(preview.merge!, preview.mergedMarks)).toBe(raw)
    const result = toSearchInventory(preview.merge!, syntheticCatalog())
    expect(result.status).toBe('ready')
    expect(JSON.stringify(result.snapshot)).not.toMatch(/zero_decorations|favorites|test:defense-jewel|test:instance|個人用ラベル/)
  })

  it('uses the union on merge, but a positive quantity always supersedes an earlier confirmed zero', () => {
    const current = syntheticProfile()
    const incoming = syntheticProfile()
    incoming.profile_id = 'test:incoming'
    incoming.decorations = [{ decoration_id: 'test:defense-jewel', quantity: 3 }]
    incoming.appraisal_charms[0]!.instance_id = 'test:another'
    const raw = exportCheckerBackup(incoming, {
      zero_decorations: ['test:attack-jewel', 'test:unknown-jewel'], favorites: ['test:another'],
    })
    const preview = previewCheckerImport(raw, current, marks, syntheticCatalog())
    expect(preview.merge?.profile_id).toBe(current.profile_id)
    expect(preview.replace.profile_id).toBe(incoming.profile_id)
    expect(preview.mergedMarks).toEqual({
      zero_decorations: ['test:unknown-jewel'], favorites: ['test:another', 'test:instance'],
    })
    const again = previewCheckerImport(raw, preview.merge!, preview.mergedMarks, syntheticCatalog())
    expect(again.markChanges.merge).toBe(0)
    expect(again.changes.merge).toBe(0)
    expect(again.mergedMarks).toEqual(preview.mergedMarks)
  })

  it('retains marks when merging ordinary v1, clears them when replacing, and prunes deleted favorites', () => {
    const profile = syntheticProfile()
    const preview = previewCheckerImport(exportProfile(profile), profile, marks, syntheticCatalog())
    expect(preview).toMatchObject({
      extended: false, importedMarks: emptyMarks(), mergedMarks: marks,
      markChanges: { merge: 0, replace: 2 },
    })
    expect(marksFor({ ...profile, appraisal_charms: [] }, marks).favorites).toEqual([])
    const next = withMark(marks, 'zero_decorations', 'test:defense-jewel', false)
    expect(next.zero_decorations).toEqual([])
    expect(marks.zero_decorations).toHaveLength(1)
  })

  it('does not merge two different abilities for the same instance ID, even in a full backup', () => {
    const incoming = syntheticProfile()
    incoming.appraisal_charms[0]!.skills[0]!.level = 2
    const preview = previewCheckerImport(exportCheckerBackup(incoming, marks), syntheticProfile(), marks, syntheticCatalog())
    expect(preview.merge).toBeNull()
    expect(preview.conflicts).toEqual(['test:instance'])
    expect(preview.replace).toEqual(normalizeProfile(incoming))
  })

  it.each([
    { profile_id: 'test:other' }, { schema_version: 2 }, { favorites: ['test:missing'] },
    { zero_decorations: ['test:attack-jewel'] }, { favorites: ['test:instance', 'test:instance'] },
    { zero_decorations: [' '] }, { favorites: [1] }, { favorites: null }, { unknown: true },
  ])('rejects inconsistent or malformed annotations %j', (patch) => {
    const profile = syntheticProfile()
    const raw = JSON.stringify({ format: 'mhwilds-checker-backup-v1', profile, marks: { ...markedProfile(profile, marks), ...patch } })
    expect(() => previewCheckerImport(raw, profile, marks, syntheticCatalog())).toThrow()
    expect(profile).toEqual(syntheticProfile())
  })

  it('rejects unrecognized envelopes and invalid identifier lengths', () => {
    const profile = syntheticProfile()
    const raw = JSON.stringify({ format: 'future', profile, marks: markedProfile(profile, marks) })
    expect(() => previewCheckerImport(raw, profile, marks, syntheticCatalog())).toThrow(/unsupported checker backup/)
    expect(() => parseMarks({ ...markedProfile(profile, marks), favorites: ['a'.repeat(513)] })).toThrow()
  })
})
