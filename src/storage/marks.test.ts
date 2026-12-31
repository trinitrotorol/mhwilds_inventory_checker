// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import { exportProfile } from '../domain'
import { emptyMarks } from '../domain/marks'
import { syntheticProfile } from '../test/domain-fixtures'
import { createInventoryStore, INVENTORY_STORAGE_KEY, MARKS_STORAGE_KEY } from './index'
import type { StorageAdapter } from './index'

const marks = { favorites: ['test:instance'], zero_decorations: ['test:defense-jewel'] }
const initial = exportProfile(syntheticProfile())

function setup() {
  const data = new Map([[INVENTORY_STORAGE_KEY, initial]])
  const storage: StorageAdapter = {
    getItem: (key) => data.get(key) ?? null,
    setItem: vi.fn((key, value) => { data.set(key, value) }),
    removeItem: (key) => { data.delete(key) },
  }
  const store = createInventoryStore({ storage, id: () => 'test', locks: null })
  return { store, storage, data }
}

describe('editor storage beside the shared profile', () => {
  it('persists, notifies and detects competing marks-only edits even with identical v1 bytes', async () => {
    const { store, storage } = setup()
    const other = createInventoryStore({ storage, locks: null })
    const notify = vi.fn()
    const unsubscribe = other.subscribe(notify)
    const first = await store.write(syntheticProfile(), initial, { value: marks, expectedRaw: null })
    expect(first.status).toBe('saved')
    expect(notify).toHaveBeenCalledTimes(1)
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    expect(other.read()).toEqual({ status: 'ready', raw: initial, profile: syntheticProfile() })
    expect(other.readEditor().marks).toEqual(marks)
    const stale = await other.write(syntheticProfile(), initial, { value: emptyMarks(), expectedRaw: null })
    expect(stale.status).toBe('conflict')
    expect(storage.setItem).toHaveBeenCalledTimes(1)
    unsubscribe()
    await other.write(syntheticProfile(), initial, { value: emptyMarks(), expectedRaw: first.marksRaw! })
    expect(notify).toHaveBeenCalledTimes(1)
    expect(store.readEditor().marks).toEqual(emptyMarks())
  })

  it('accepts at most one competing write on the same adapter', async () => {
    const { store, storage } = setup()
    const other = createInventoryStore({ storage, locks: null })
    const result = await Promise.all([store, other].map((editor) =>
      editor.write(syntheticProfile(), initial, { expectedRaw: null, value: marks })))
    expect(result.map((r) => r.status).sort()).toEqual(['conflict', 'saved'])
  })

  it.each([true, false])('restores the prior marks after the profile write runs out of quota (prior marks %s)', async (existing) => {
    const { store, data, storage } = setup()
    if (existing) await store.write(syntheticProfile(), initial, { value: marks, expectedRaw: null })
    const before = new Map(data)
    const set = storage.setItem
    storage.setItem = (key, raw) => {
      if (key === INVENTORY_STORAGE_KEY) throw Object.assign(new Error(), { name: 'QuotaExceededError' })
      set(key, raw)
    }
    const profile = syntheticProfile()
    profile.fixed_charms[0]!.quantity++
    const result = await store.write(profile, initial, {
      value: existing ? emptyMarks() : marks, expectedRaw: store.readEditor().marksRaw,
    })
    expect(result).toMatchObject({ status: 'failed', error: expect.stringContaining('保存領域が不足') })
    expect(data).toEqual(before)
  })

  it('refuses implicit repair and archives malformed marks verbatim on explicit recovery only', async () => {
    const { store, data } = setup()
    data.set(MARKS_STORAGE_KEY, '{broken')
    const edit = { value: emptyMarks(), expectedRaw: '{broken' }
    expect(store.readEditor()).toMatchObject({ marksError: true, marks: emptyMarks(), status: 'ready' })
    expect((await store.write(syntheticProfile(), initial, edit)).status).toBe('failed')
    expect(data.get(MARKS_STORAGE_KEY)).toBe('{broken')
    expect((await store.recover(syntheticProfile(), initial, edit)).status).toBe('saved')
    expect(data.get(`${MARKS_STORAGE_KEY}.recovery.test`)).toBe('{broken')
    expect(data.has(`${INVENTORY_STORAGE_KEY}.recovery.test`)).toBe(false)
    expect(store.readEditor()).toMatchObject({ raw: initial, marks: emptyMarks(), marksError: false })
  })

  it('does not overwrite either record when archiving would collide', async () => {
    const { store, data } = setup()
    data.set(MARKS_STORAGE_KEY, 'broken')
    data.set(`${MARKS_STORAGE_KEY}.recovery.test`, 'prior')
    const original = new Map(data)
    const edit = { value: emptyMarks(), expectedRaw: 'broken' }
    expect((await store.recover(syntheticProfile(), initial, edit)).status).toBe('failed')
    expect(data).toEqual(original)
  })

  it('ignores marks for a different profile and clears obsolete marks on owned items', async () => {
    const { store, data } = setup()
    await store.write(syntheticProfile(), initial, { value: marks, expectedRaw: null })
    const profile = syntheticProfile()
    data.set(INVENTORY_STORAGE_KEY, exportProfile({ ...profile, profile_id: 'test:another' }))
    expect(store.readEditor().marks).toEqual(emptyMarks())
    profile.decorations.push({ decoration_id: 'test:defense-jewel', quantity: 1 })
    profile.appraisal_charms = []
    data.set(INVENTORY_STORAGE_KEY, exportProfile(profile))
    expect(store.readEditor().marks).toEqual(emptyMarks())
  })
})
