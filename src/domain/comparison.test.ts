// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { syntheticAppraisal } from '../test/domain-fixtures'
import type { AppraisalCharm } from './types'
import { indexAppraisals } from './comparison'

const charm = (id: string, changes: Partial<AppraisalCharm> = {}): AppraisalCharm =>
  ({ ...syntheticAppraisal(), instance_id: id, ...changes })
const base = charm('one')

describe('appraisal comparison', () => {
  it('groups equal abilities across labels, rarity, quantity and order without editing the profile', () => {
    const other = charm('two', {
      skills: [...base.skills].reverse(), rarity: 7, label: '別の名前', quantity: 3,
    })
    const before = JSON.stringify([base, other])
    const { duplicates, compare } = indexAppraisals([base, other], new Set())
    expect(duplicates).toEqual(new Set(['one', 'two']))
    expect(compare('one')).toEqual({ target: base, equivalent: [other], stronger: [] })
    expect(JSON.stringify([base, other])).toBe(before)
  })

  it('requires a distinct slot of the same kind and every skill at an equal or higher level', () => {
    const target = charm('one', { slots: [...base.slots, { kind: 'armor', level: 1 }] })
    const same = charm('same', { slots: [target.slots[0]!, target.slots[2]!, target.slots[1]!] })
    const extra = charm('extra', { slots: [...same.slots, { kind: 'armor', level: 1 }] })
    const upgraded = charm('upgraded', {
      slots: [{ kind: 'weapon', level: 2 }, { kind: 'armor', level: 1 }, { kind: 'armor', level: 3 }],
      skills: [{ skill_id: 'test:attack', level: 2 }, base.skills[1]!],
    })
    const missing = charm('missing', { slots: upgraded.slots, skills: [base.skills[0]!] })
    const wrongKind = charm('kind', { slots: upgraded.slots.map((slot) => ({ ...slot, kind: 'armor' })) })
    const noCapacity = charm('short', { slots: upgraded.slots.slice(0, 2) })
    const weak = charm('weak', { slots: upgraded.slots.map((slot) => ({ ...slot, level: 1 })) })
    const index = indexAppraisals([target, same, extra, upgraded, missing, wrongKind, noCapacity, weak], new Set())
    expect(index.compare('one')).toEqual({ target, equivalent: [same], stronger: [extra, upgraded] })
  })

  it('keeps invalid, missing and zero-quantity instances out of both groups and candidates', () => {
    const { compare, duplicates } = indexAppraisals([base, charm('gone', { quantity: 0 }), charm('invalid')], new Set(['invalid']))
    expect(duplicates.size).toBe(0)
    expect(compare('one')).toEqual({ target: base, equivalent: [], stronger: [] })
    for (const id of ['gone', 'invalid', 'unknown']) expect(compare(id)).toBeNull()
  })
})
