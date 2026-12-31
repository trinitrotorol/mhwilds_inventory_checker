import { MAX_ENTRIES, parseBoundedJson, parseProfile, ValidationError } from './validation'
import { normalizeProfile } from './profile'
import { previewImport } from './backup'
import type { CheckerCatalog, InventoryProfile } from './types'

// These are checker-only. Neither shared v1 profiles nor search constraints gain new fields.
export interface Marks {
  zero_decorations: string[]
  favorites: string[]
}

export function emptyMarks(): Marks {
  return { zero_decorations: [], favorites: [] }
}

function ids(value: unknown, path: string): string[] {
  if (!Array.isArray(value) || value.length > MAX_ENTRIES ||
      value.some((id) => typeof id !== 'string' || !id || id.trim() !== id || [...id].length > 512) ||
      new Set(value).size !== value.length) {
    throw new ValidationError(path, 'invalid or duplicate IDs')
  }
  return value
}

export function parseMarks(value: unknown): Marks & { schema_version: 1, profile_id: string } {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 4 || !('schema_version' in value) || value.schema_version !== 1 ||
      !('profile_id' in value) || typeof value.profile_id !== 'string' ||
      !value.profile_id || value.profile_id.trim() !== value.profile_id || [...value.profile_id].length > 512 ||
      !('zero_decorations' in value) || !('favorites' in value)) {
    throw new ValidationError('$.marks', 'invalid checker marks')
  }
  return {
    schema_version: 1, profile_id: value.profile_id,
    zero_decorations: ids(value.zero_decorations, '$.marks.zero_decorations'),
    favorites: ids(value.favorites, '$.marks.favorites'),
  }
}

export function marksFor(profile: InventoryProfile, marks: Marks): Marks {
  const owned = new Set(profile.decorations.filter((row) => row.quantity > 0).map((row) => row.decoration_id))
  const charms = new Set(profile.appraisal_charms.map((row) => row.instance_id))
  return {
    zero_decorations: marks.zero_decorations.filter((id) => !owned.has(id)).sort(),
    favorites: marks.favorites.filter((id) => charms.has(id)).sort(),
  }
}

export function withMark(marks: Marks, kind: keyof Marks, id: string, enabled: boolean): Marks {
  const entries = new Set(marks[kind])
  if (enabled) entries.add(id)
  else entries.delete(id)
  return { ...marks, [kind]: [...entries] }
}

export function markedProfile(profile: InventoryProfile, marks: Marks) {
  return parseMarks({ schema_version: 1, profile_id: profile.profile_id, ...marksFor(profile, marks) })
}

const format = 'mhwilds-checker-backup-v1'

export function exportCheckerBackup(value: InventoryProfile, marks: Marks): string {
  const profile = normalizeProfile(value)
  const raw = JSON.stringify({ format, profile, marks: markedProfile(profile, marks) }, null, 2) + '\n'
  parseBoundedJson(raw)
  return raw
}

export function previewCheckerImport(raw: string, current: InventoryProfile, marks: Marks, catalog: CheckerCatalog) {
  const data = parseBoundedJson(raw)
  let importedMarks = emptyMarks()
  let profileText = raw
  const extended = data !== null && typeof data === 'object' && 'format' in data
  if (extended) {
    if (data.format !== format || Object.keys(data).length !== 3 || !('profile' in data) || !('marks' in data)) {
      throw new ValidationError('$', 'unsupported checker backup')
    }
    const profile = parseProfile(data.profile)
    const annotations = parseMarks(data.marks)
    importedMarks = marksFor(normalizeProfile(profile), annotations)
    if (annotations.profile_id !== profile.profile_id ||
        importedMarks.zero_decorations.length !== annotations.zero_decorations.length ||
        importedMarks.favorites.length !== annotations.favorites.length) {
      throw new ValidationError('$.marks', 'marks do not match profile')
    }
    profileText = JSON.stringify(profile)
  }
  const preview = previewImport(profileText, current, catalog)
  const combined = {
    zero_decorations: [...new Set([...marks.zero_decorations, ...importedMarks.zero_decorations])],
    favorites: [...new Set([...marks.favorites, ...importedMarks.favorites])],
  }
  const mergedMarks = preview.merge ? marksFor(preview.merge, combined) : emptyMarks()
  const marksOverflow = mergedMarks.zero_decorations.length > MAX_ENTRIES ||
    mergedMarks.favorites.length > MAX_ENTRIES
  function markChanges(next: Marks) {
    const count = (key: keyof Marks) => {
      const before = new Set(marks[key])
      const after = new Set(next[key])
      return marks[key].filter((id) => !after.has(id)).length +
        next[key].filter((id) => !before.has(id)).length
    }
    return count('zero_decorations') + count('favorites')
  }
  return {
    ...preview, extended, importedMarks, mergedMarks, marksOverflow,
    merge: marksOverflow ? null : preview.merge,
    markChanges: { merge: markChanges(mergedMarks), replace: markChanges(importedMarks) },
  }
}
