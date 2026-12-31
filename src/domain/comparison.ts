import type { AppraisalCharm, Slot } from './types'

// Comparison is about available skills and slot capacity, never label, rarity or quantity.
// The ordered slots in the saved instance must remain unchanged for pattern validation.
function capacities(slots: Slot[], kind: Slot['kind']) {
  return slots.filter((slot) => slot.kind === kind).map((slot) => slot.level).sort((a, b) => b - a)
}

function abilityKey(charm: AppraisalCharm) {
  return JSON.stringify([
    [...charm.skills]
      .sort((a, b) => a.skill_id < b.skill_id ? -1 : a.skill_id > b.skill_id ? 1 : 0)
      .map((skill) => [skill.skill_id, skill.level]),
    capacities(charm.slots, 'weapon'), capacities(charm.slots, 'armor'),
  ])
}

export function equivalentCount(draft: AppraisalCharm, saved: AppraisalCharm[]) {
  const key = abilityKey(draft)
  return saved.filter((item) => item.instance_id !== draft.instance_id && item.quantity > 0 &&
    abilityKey(item) === key).length
}

function covers(candidate: AppraisalCharm, target: AppraisalCharm) {
  if (!target.skills.every((required) => candidate.skills.some((actual) =>
    actual.skill_id === required.skill_id && actual.level >= required.level))) return false
  // Descending pairs give every required slot a distinct, compatible slot.
  return (['weapon', 'armor'] as const).every((kind) => {
    const available = capacities(candidate.slots, kind)
    return capacities(target.slots, kind).every((level, index) => (available[index] ?? 0) >= level)
  })
}

export function indexAppraisals(items: AppraisalCharm[], invalidIds: ReadonlySet<string>) {
  const valid = items.filter((item) => item.quantity > 0 && !invalidIds.has(item.instance_id))
  const groups = new Map<string, AppraisalCharm[]>()
  for (const item of valid) {
    const key = abilityKey(item)
    const group = groups.get(key) ?? []
    group.push(item)
    groups.set(key, group)
  }
  const duplicates = new Set<string>()
  for (const group of groups.values()) {
    if (group.length > 1) group.forEach((item) => duplicates.add(item.instance_id))
  }

  function compare(instanceId: string) {
    const target = valid.find((item) => item.instance_id === instanceId)
    if (!target) return null
    const same = groups.get(abilityKey(target)) ?? []
    const equivalent = same.filter((item) => item.instance_id !== target.instance_id)
    const identical = new Set(same)
    const stronger = valid.filter((item) => !identical.has(item) && covers(item, target))
    return { target, equivalent, stronger }
  }
  return { duplicates, compare }
}
