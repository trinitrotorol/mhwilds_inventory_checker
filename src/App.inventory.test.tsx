import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { exportProfile, MAX_CATALOG_BYTES } from './domain'
import { emptyMarks, exportCheckerBackup, markedProfile } from './domain/marks'
import { LOCALE_STORAGE_KEY } from './i18n/locale'
import { createInventoryStore, INVENTORY_STORAGE_KEY, MARKS_STORAGE_KEY } from './storage'
import { syntheticAppraisal, syntheticCatalog, syntheticProfile } from './test/domain-fixtures'
import * as download from './ui/download'

function mount(profile = syntheticProfile(), catalog = syntheticCatalog()) {
  localStorage.setItem(INVENTORY_STORAGE_KEY, exportProfile(profile))
  const store = createInventoryStore({ storage: localStorage, locks: null })
  const catalogLoader = { load: async () => ({ status: 'ready' as const, catalog }), dispose: () => {} }
  const view = render(<App store={store} catalogLoader={catalogLoader} />)
  return { store, ...view }
}

const button = (name: string) => screen.getByRole('button', { name })
const click = (name: string) => fireEvent.click(button(name))
const ready = () => screen.findByRole('heading', { name: '試験攻撃珠' })
const saved = () => screen.findByText('このブラウザに保存済み')
const marks = { zero_decorations: ['test:defense-jewel'], favorites: ['test:instance'] }

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); history.replaceState(null, '', '/') })
afterEach(() => { vi.restoreAllMocks(); history.replaceState(null, '', '/') })

describe('inventory workflows', () => {
  it('offers only skills and levels found in rolls, warns about duplicates and accepts whole full-width counts', async () => {
    const { store } = mount()
    await ready()
    click('鑑定護石')
    click('＋ 鑑定護石を登録')
    expect(button('この護石を保存')).toBeDisabled()
    fireEvent.change(screen.getByLabelText('ルールから入力を開始'), { target: { value: 'test:pattern' } })
    const editor = within(screen.getByRole('dialog'))
    expect(editor.getByText(/同じ性能の護石がすでに1個体/)).toBeInTheDocument()
    expect(editor.queryByRole('option', { name: '試験シリーズ' })).toBeNull()
    expect(editor.getByRole('button', { name: '＋ スキルを追加' })).toBeDisabled()
    const skill = editor.getByLabelText('スキル 1')
    expect(within(skill).getByRole('option', { name: '試験防御' })).toBeDisabled()
    expect(within(editor.getByLabelText('レベル 1')).getAllByRole('option')).toHaveLength(1)
    fireEvent.change(editor.getByLabelText('所持数'), { target: { value: '０' } })
    expect(button('この護石を保存')).toBeDisabled()
    fireEvent.change(editor.getByLabelText('所持数'), { target: { value: '２' } })
    click('この護石を保存')
    await saved()
    expect(store.read().profile?.appraisal_charms.map((charm) => charm.quantity).sort()).toEqual([1, 2])
  })

  it('distinguishes unchecked and zero on reload, with undo, full-width entry and a fixed charm edit', async () => {
    const app = mount()
    await ready()
    const getCount = () => screen.getByRole('textbox', { name: 'test:defense-jewelの所持数' })
    expect(getCount()).toHaveValue('')
    click('test:defense-jewelを0個で確認')
    await saved()
    expect(getCount()).toHaveValue('0')
    expect(app.store.read().raw).toBe(exportProfile(syntheticProfile()))
    click('直前の入力を戻す')
    await saved()
    expect(getCount()).toHaveValue('')
    click('test:defense-jewelを0個で確認')
    await saved()
    app.unmount()
    const { store } = mount()
    await ready()
    expect(getCount()).toHaveValue('0')
    fireEvent.change(screen.getByLabelText('所持状態'), { target: { value: 'zero' } })
    expect(screen.queryByRole('heading', { name: '試験攻撃珠' })).toBeNull()
    fireEvent.change(getCount(), { target: { value: '１２' } })
    fireEvent.keyDown(getCount(), { key: 'Enter' })
    await saved()
    expect(store.readEditor().marks.zero_decorations).toEqual([])
    expect(store.read().profile?.decorations[1]?.quantity).toBe(12)
    click('直前の入力を戻す')
    await saved()
    expect(getCount()).toHaveValue('0')
    click('固定護石')
    click('試験護石を1個増やす')
    await saved()
    expect(store.read().profile?.fixed_charms[0]?.quantity).toBe(4)
    expect(store.readEditor().marks.zero_decorations).toHaveLength(1)
  })

  it('compares duplicates, filters favorites, and removes only the deleted instance and its favorite', async () => {
    const profile = syntheticProfile()
    profile.appraisal_charms.push({ ...syntheticAppraisal(), instance_id: 'test:two', label: '二つ目' })
    const { store } = mount(profile)
    await ready()
    click('鑑定護石')
    expect(screen.getAllByText('同じ性能の護石あり')).toHaveLength(2)
    click('個人用ラベルの性能を比較')
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByText('二つ目')).toBeInTheDocument()
    expect(dialog.getByText('同じ性能の護石 (1)')).toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: '閉じる' }))
    click('個人用ラベルのお気に入り')
    await saved()
    expect(store.read().raw).toBe(exportProfile(profile))
    fireEvent.change(screen.getByLabelText('表示する護石'), { target: { value: 'favorites' } })
    expect(screen.queryByText('二つ目')).toBeNull()
    click('個人用ラベルを削除')
    click('この鑑定護石を削除')
    await saved()
    expect(store.readEditor().marks).toEqual(emptyMarks())
    expect(store.read().profile?.appraisal_charms.map((item) => item.label)).toEqual(['二つ目'])
  })

  it('restores a full backup, previews separate change counts, and explicitly clears both records on reset', async () => {
    const save = vi.spyOn(download, 'downloadText').mockImplementation(() => {})
    const { store } = mount()
    await ready()
    const raw = exportCheckerBackup(syntheticProfile(), marks)
    const input = screen.getByLabelText('復元するJSONファイル')
    fireEvent.change(input, { target: { files: [{ size: raw.length, text: async () => raw }] } })
    const preview = within(await screen.findByRole('dialog', { name: 'バックアップの取込確認' }))
    expect(preview.getByText(/確認情報の変更 2件/)).toBeVisible()
    expect(store.readEditor().marks).toEqual(emptyMarks())
    fireEvent.click(preview.getByRole('button', { name: '統合して保存' }))
    await saved()
    expect(store.readEditor().marks).toEqual(marks)
    click('確認情報付きJSONを保存')
    expect(save).toHaveBeenCalledWith(raw, expect.stringMatching(/^mhwilds-checker-backup-v1-/))
    click('所持情報を初期化')
    expect(screen.getByText('0個の確認状況とお気に入りも削除します。')).toBeInTheDocument()
    click('登録をすべて初期化')
    await saved()
    expect(store.readEditor().marks).toEqual(emptyMarks())
    expect(store.read().profile).toMatchObject({ decorations: [], fixed_charms: [], appraisal_charms: [] })
  })

  it('archives only damaged marks and leaves all shared v1 bytes intact', async () => {
    localStorage.setItem(MARKS_STORAGE_KEY, 'damaged')
    const { store } = mount()
    await ready()
    expect(button('試験攻撃珠を1個増やす')).toBeDisabled()
    click('確認情報だけを初期化')
    click('退避して確認情報を初期化')
    await saved()
    expect(store.readEditor().marksError).toBe(false)
    expect(store.read().raw).toBe(exportProfile(syntheticProfile()))
    expect(button('試験攻撃珠を1個増やす')).toBeEnabled()
    expect(Object.keys(localStorage).some((key) =>
      key.startsWith(MARKS_STORAGE_KEY + '.recovery.') && localStorage.getItem(key) === 'damaged')).toBe(true)
  })

  it('requires confirmation before excluding unknown entries and exports only anonymized constraints', async () => {
    const save = vi.spyOn(download, 'downloadText').mockImplementation(() => {})
    const profile = syntheticProfile()
    profile.catalog_revision = 'b'.repeat(64)
    profile.decorations.push({ decoration_id: 'test:missing', quantity: 1 })
    const { store } = mount(profile)
    await ready()
    click('検索用JSONを作成')
    expect(button('検索用JSONを保存')).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    click('検索用JSONを保存')
    expect(save).toHaveBeenCalledTimes(1)
    const [raw, file] = save.mock.calls[0]!
    expect(file).toBe('mhwilds-search-inventory-v1.json')
    expect(raw).not.toMatch(/個人用ラベル|test:instance|test:missing|profile_id|updated_at|favorites/)
    expect(JSON.parse(raw)).toMatchObject({
      catalog_revision: syntheticCatalog().revision, appraisal_charms: [{ instance_id: 'owned:0' }],
    })
    expect(store.read().raw).toBe(exportProfile(profile))
  })

  it('invalidates an open search export when only confirmations change in another tab', async () => {
    const { store } = mount()
    await ready()
    click('検索用JSONを作成')
    expect(button('検索用JSONを保存')).toBeEnabled()
    await act(async () => {
      localStorage.setItem(MARKS_STORAGE_KEY, JSON.stringify(markedProfile(syntheticProfile(), marks)))
      window.dispatchEvent(new StorageEvent('storage', { key: MARKS_STORAGE_KEY, storageArea: localStorage }))
    })
    expect(button('検索用JSONを保存')).toBeDisabled()
    expect(store.read().raw).toBe(exportProfile(syntheticProfile()))
  })

  it('accepts only bounded, valid local catalogs after a load failure and never seeds storage', async () => {
    const store = createInventoryStore({ storage: localStorage, locks: null })
    const loader = { load: async () => ({ status: 'error' as const, catalog: null }), dispose: () => {} }
    render(<App store={store} catalogLoader={loader} />)
    const input = await screen.findByLabelText('カタログをファイルから開く')
    const upload = (raw: string, size = raw.length) => {
      const arrayBuffer = vi.fn(async () => new TextEncoder().encode(raw).buffer)
      fireEvent.change(input, { target: { files: [{ size, arrayBuffer }] } })
      return arrayBuffer
    }
    expect(upload('oversize', MAX_CATALOG_BYTES + 1)).not.toHaveBeenCalled()
    await screen.findByText(/カタログを開けません/)
    upload('{"schema_version":2}')
    await waitFor(() => expect(input).toBeEnabled())
    expect(screen.getByText(/カタログを開けません/)).toBeInTheDocument()
    upload(JSON.stringify(syntheticCatalog()))
    await ready()
    expect(screen.getByText(/ファイルからカタログを読み込みました/)).toBeInTheDocument()
    expect(store.read().status).toBe('empty')
  })

  it('isolates the opt-in development demo from the actual profile, including on reload', async () => {
    const raw = exportProfile(syntheticProfile())
    localStorage.setItem(INVENTORY_STORAGE_KEY, raw)
    history.replaceState(null, '', '/?__demo=1')
    const view = render(<App />)
    await screen.findByText('翠風珠', {}, { timeout: 5000 })
    click('翠風珠を1個増やす')
    await saved()
    view.unmount()
    render(<App />)
    expect(await screen.findByRole('textbox', { name: '翠風珠の所持数' })).toHaveValue('1')
    fireEvent.change(screen.getByLabelText('言語 / Language'), { target: { value: 'en' } })
    await screen.findByRole('heading', { name: 'Breeze Jewel' })
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBeNull()
    expect(localStorage.getItem(INVENTORY_STORAGE_KEY)).toBe(raw)
    expect(localStorage.getItem(MARKS_STORAGE_KEY)).toBeNull()
  })
})
