import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { backupFilename, createProfile, exportProfile, inspectProfile, MAX_PROFILE_BYTES } from './domain'
import { createCatalogLoader } from './catalog'
import { SiteHeader, CategoryNavigation } from './components/InventoryNavigation'
import { createInventoryStore } from './storage'
import type { AppraisalCharm } from './domain'
import { AppraisalEditor } from './components/AppraisalEditor'
import { Modal } from './components/Modal'
import { CatalogInventory } from './components/CatalogInventory'
import { AppraisalInventory } from './components/AppraisalInventory'
import { CatalogUnavailable } from './components/CatalogUnavailable'
import { SearchExport } from './components/SearchExport'
import { emptyMarks, exportCheckerBackup, previewCheckerImport, withMark } from './domain/marks'
import { downloadText } from './ui/download'
import { changeQuantity, emptyFilters, inventorySummary, orphanDescriptions, quantityFor } from './ui/selectors'
import type { Filters, InventoryKind } from './ui/selectors'
import { useInventory } from './ui/useInventory'
import type { InventoryStore } from './ui/useInventory'
import { LocaleProvider } from './i18n/LocaleProvider'
import { useLocale } from './i18n/context'
import { loadEnglishNames, localizeCatalog } from './i18n/names'
import type { EnglishNames } from './i18n/names'
import { ImportDialog } from './components/ImportDialog'
import { serviceRoutes } from './routes'

type CatalogLoader = ReturnType<typeof createCatalogLoader>
type ImportPreview = ReturnType<typeof previewCheckerImport>
type QuantityKind = 'decorations' | 'fixed_charms'
type LastEdit = { kind: QuantityKind, id: string, value: number | null, revision: number }
type DialogState =
  | { kind: 'appraisal', title: string, value: AppraisalCharm, editingId?: string, revision: number }
  | { kind: 'delete', value: AppraisalCharm, revision: number }
  | { kind: 'reset' | 'reload' | 'repair', revision: number }
  | { kind: 'import', preview: ImportPreview, revision: number, catalogRevision: string }

type AppProps = { store?: InventoryStore; catalogLoader?: CatalogLoader; namesLoader?: typeof loadEnglishNames }
const Preview = import.meta.env.DEV ? lazy(() => import('./variants/DecorationPreview')) : null
const Demo = import.meta.env.DEV ? lazy(() => import('./test/InventoryDemo')) : null

export function App(props: AppProps = {}) {
  if (import.meta.env.DEV && Preview && Demo) {
    const params = new URLSearchParams(window.location.search)
    const loading = <p role="status">開発用画面を読み込んでいます…</p>
    if (params.has('__variant')) {
      return <Suspense fallback={loading}><Preview title="MHWILDS 所持品チェッカー" /></Suspense>
    }
    if (params.get('__demo') === '1') {
      return (
        <Suspense fallback={loading}>
          <LocaleProvider shared={false}><Demo>{(demo) => <InventoryApp {...demo} />}</Demo></LocaleProvider>
        </Suspense>
      )
    }
  }
  return <LocaleProvider><InventoryApp {...props} /></LocaleProvider>
}
function InventoryApp({ store: providedStore, catalogLoader: providedLoader, namesLoader = loadEnglishNames }: AppProps) {
  const { locale, t } = useLocale()
  const [englishNames, setEnglishNames] = useState<EnglishNames | null>(null)
  const [namesUnavailable, setNamesUnavailable] = useState(false)
  const [store] = useState(() => providedStore ?? createInventoryStore())
  const [loader] = useState(() => providedLoader ?? createCatalogLoader())
  const [catalogResult, setCatalogResult] = useState<Awaited<ReturnType<CatalogLoader['load']>> | null>(null)
  const [loading, setLoading] = useState(true)
  const [localCatalog, setLocalCatalog] = useState(false)
  const [lastEdit, setLastEdit] = useState<LastEdit | null>(null)
  const [reloadCatalog, setReloadCatalog] = useState(0)
  const inventory = useInventory(store)
  const originalCatalog = catalogResult?.catalog ?? null
  const englishCatalog = useMemo(() => originalCatalog ? localizeCatalog(originalCatalog, englishNames) : null, [originalCatalog, englishNames])
  const catalog = locale === 'en' ? englishCatalog : originalCatalog
  const alternateCatalog = locale === 'en' ? originalCatalog : englishCatalog
  const emptyProfile = useMemo(() => createProfile(catalog?.revision ?? null), [catalog?.revision])
  const profile = inventory.profile ?? emptyProfile
  const [category, setCategory] = useState<InventoryKind>('decorations')
  const [decorationFilters, setDecorationFilters] = useState<Filters>(emptyFilters)
  const [fixedFilters, setFixedFilters] = useState<Filters>(emptyFilters)
  const [appraisalQuery, setAppraisalQuery] = useState('')
  const [dialog, setDialog] = useState<DialogState | null>(null)
  const [importError, setImportError] = useState('')
  const [readingFile, setReadingFile] = useState(false)
  const [actionError, setActionError] = useState('')
  const blocked = ['unsaved', 'conflict'].includes(inventory.saveState) || inventory.loaded.status === 'unavailable'
  const editable = Boolean(catalog) && !loading && !blocked &&
    !inventory.loaded.marksError && inventory.loaded.status !== 'corrupt'
  const summary = useMemo(() => catalog ? inventorySummary(catalog, profile) : null, [catalog, profile])
  const orphans = useMemo(() => catalog ? orphanDescriptions(catalog, profile) : [], [catalog, profile])
  const appraisalIssues = useMemo(() => catalog ? inspectProfile(profile, catalog).appraisal_charms : [], [catalog, profile])
  const invalidIds = useMemo(() => new Set(appraisalIssues.map((issue) => issue.instance_id)), [appraisalIssues])
  const needsRecovery = inventory.loaded.status === 'corrupt' || inventory.loaded.marksError
  const hasMarks = Boolean(inventory.marks.zero_decorations.length || inventory.marks.favorites.length)
  useEffect(() => {
    const abort = new AbortController()
    void loader.load(abort.signal).then((result) => {
      if (abort.signal.aborted) return
      setLocalCatalog(false)
      setCatalogResult(result)
      setLoading(false)
    }).catch(() => {
      if (abort.signal.aborted) return
      setCatalogResult({ status: 'error', catalog: null, error: 'カタログの読込みに失敗しました。' })
      setLoading(false)
    })
    return () => abort.abort()
  }, [loader, reloadCatalog])
  useEffect(() => {
    if (locale !== 'en' || englishNames) return
    const abort = new AbortController()
    const timeout = setTimeout(() => { abort.abort(); setNamesUnavailable(true) }, 15_000)
    void namesLoader(abort.signal).then((names) => { if (!abort.signal.aborted) { setEnglishNames(names); setNamesUnavailable(false) } }).catch(() => { if (!abort.signal.aborted) setNamesUnavailable(true) })
    return () => { clearTimeout(timeout); abort.abort() }
  }, [locale, englishNames, namesLoader])

  function updateQuantity(kind: QuantityKind, id: string, value: number | null, delta = false, expectedRevision?: number) {
    const previous = quantityFor(profile, kind, id)
    const wasUnknown = kind === 'decorations' && !previous && !inventory.marks.zero_decorations.includes(id)
    const accepted = inventory.update((current) => {
      const base = current ?? emptyProfile
      const next = delta ? quantityFor(base, kind, id) + (value ?? 0) : value ?? 0
      return changeQuantity(base, kind, id, next)
    }, expectedRevision, false, (marks) =>
      kind === 'decorations' ? withMark(marks, 'zero_decorations', id, value !== null) : marks)
    if (accepted) {
      setLastEdit({ kind, id, value: wasUnknown ? null : previous, revision: inventory.revision + 1 })
    }
    return accepted
  }

  function undoQuantity() {
    if (!lastEdit || lastEdit.revision !== inventory.revision) return
    if (updateQuantity(lastEdit.kind, lastEdit.id, lastEdit.value, false, lastEdit.revision)) setLastEdit(null)
  }

  function reloadCatalogData() {
    setLoading(true)
    setLocalCatalog(false)
    setReloadCatalog((value) => value + 1)
  }

  function openAppraisal(value?: AppraisalCharm, clone = false) {
    const firstPattern = catalog?.appraisal_charm_patterns[0]
    const initial: AppraisalCharm = value ? { ...value, instance_id: clone ? crypto.randomUUID() : value.instance_id, skills: value.skills.map((skill) => ({ ...skill })), slots: value.slots.map((slot) => ({ ...slot })) } : { instance_id: crypto.randomUUID(), rarity: firstPattern?.rarity ?? 1, skills: [], slots: [], quantity: 1 }
    setDialog({ kind: 'appraisal', title: value ? clone ? t("鑑定護石を複製") : t("鑑定護石を編集") : t("鑑定護石を登録"), value: initial, editingId: value && !clone ? value.instance_id : undefined, revision: inventory.revision })
  }
  function saveAppraisal(value: AppraisalCharm) {
    if (dialog?.kind !== 'appraisal') return
    if (profile.appraisal_charms.some((entry) => entry.instance_id === value.instance_id && entry.instance_id !== dialog.editingId)) { setActionError(t("個体IDが重複しています。画面を閉じて、再度登録してください。")); return }
    const accepted = inventory.update((current) => ({ ...(current ?? emptyProfile), appraisal_charms: [...(current ?? emptyProfile).appraisal_charms.filter((entry) => entry.instance_id !== dialog.editingId), value] }), dialog.revision)
    if (accepted) setDialog(null)
  }
  async function readBackup(file: File) {
    setImportError('')
    if (file.size > MAX_PROFILE_BYTES) { setImportError(t("ファイルが大きすぎます。{0} MiB 以下のJSONを選択してください。", MAX_PROFILE_BYTES / 1024 / 1024)); return }
    const revision = inventory.revision
    setReadingFile(true)
    try {
      if (!catalog) throw new Error(t("カタログを読み込んでから取り込んでください。"))
      const preview = previewCheckerImport(await file.text(), profile, inventory.marks, catalog)
      setDialog({ kind: 'import', preview, revision, catalogRevision: catalog.revision })
    } catch (error) { setImportError(error instanceof Error ? error.message : t("JSONを読み込めませんでした。")) }
    finally { setReadingFile(false) }
  }
  function exportBackup() { downloadText(exportProfile(profile), backupFilename(profile)) }

  function exportWithMarks() {
    try {
      const filename = backupFilename(profile).replace('inventory-v1', 'checker-backup-v1')
      downloadText(exportCheckerBackup(profile, inventory.marks), filename)
      setImportError('')
    } catch {
      setImportError(t('確認情報付きの保存に失敗しました。通常のJSONを保存して件数を確認してください。'))
    }
  }

  function backupActions() {
    return <>
      <button disabled={!inventory.profile} onClick={exportBackup}>{t('JSONを退避')}</button>
      {hasMarks && <button onClick={exportWithMarks}>{t('確認情報付きJSONを保存')}</button>}
    </>
  }

  return <>
    <a className="skip-link" href="#inventory-content">{t("所持品の入力へ移動")}</a>
    <SiteHeader catalog={catalog} />
    <main className="main-content" id="main-content">
      {locale === 'en' && namesUnavailable && <p className="notice warning" role="status">{t("翻訳名を読み込めませんでした。元の名前を表示しています。")}</p>}
      {inventory.error && <div className="notice warning" role="alert"><p>{t(inventory.error)}</p><button onClick={() => setDialog({ kind: 'reload', revision: inventory.revision })} disabled={inventory.saveState === 'saving'}>{t("最新の保存データを読み込む")}</button></div>}
      {inventory.loaded.status === 'corrupt' && <div className="notice error" role="alert"><strong>{t("保存データを読み込めません。元のデータは保持されています。")}</strong><p>{t("破損または未対応の形式です。下のバックアップ欄で元データを退避し、JSONの復元または明示的な初期化を行ってください。")}</p></div>}
      {inventory.loaded.status === 'unavailable' && <p className="notice error" role="alert">{t("このブラウザでは保存領域を利用できません。ブラウザのプライバシー設定を確認してください。")}</p>}
      {inventory.loaded.marksError && <div className="notice error" role="alert">
        <p>{t('確認状況とお気に入りを読み込めません。元データを退避してからバックアップを復元してください。')}</p>
        {inventory.loaded.marksRaw !== null && <button type="button" onClick={() =>
          downloadText(inventory.loaded.marksRaw ?? '', 'mhwilds-marks-recovery.json')}>{t('確認情報の原文を退避')}</button>}
        {inventory.loaded.status === 'ready' && inventory.loaded.marksRaw !== null &&
          <button disabled={blocked || inventory.saveState === 'saving'}
            onClick={() => setDialog({ kind: 'repair', revision: inventory.revision })}>
            {t('確認情報だけを初期化')}
          </button>}
      </div>}
      {localCatalog && <p className="notice" role="status">{t('ファイルからカタログを読み込みました。ページを再読込みすると配布元に再接続します。')}</p>}
      {catalogResult?.status === 'stale' && <p className="notice warning" role="alert">{t("カタログの更新に失敗しました。前回正常に取得したデータを表示しています。再読込みで更新を試せます。")}</p>}
      {catalog && inventory.profile && profile.catalog_revision !== catalog.revision && <div className="notice warning"><p>{t("保存時と現在のカタログの版が異なります。現在のカタログにない所持品は削除せず保持しています。内容を確認して参照版を更新すると、現在の検索に利用できます。")}</p><button disabled={!editable} onClick={() => inventory.update((current) => ({ ...(current ?? emptyProfile), catalog_revision: catalog.revision }))}>{t("カタログ参照を更新")}</button></div>}
      {orphans.length > 0 && <details className="notice warning"><summary>{t("現在のカタログにない所持品 {0}種類を保持しています", orphans.length)}</summary><p>{t("現在の検索では利用できません。JSONバックアップには含まれます。")}</p><ul>{orphans.map((orphan) => <li key={orphan}>{t(orphan)}</li>)}</ul></details>}
      {appraisalIssues.length > 0 && <details className="notice warning"><summary>{t("現在のルールで利用できない鑑定護石 {0}個体を保持しています", appraisalIssues.length)}</summary><ul>{appraisalIssues.map((entry) => <li key={entry.instance_id}>{entry.instance_id}：{entry.validation.status === 'unverifiable' ? t("検証不能") : t("能力不一致")} — {entry.validation.issues.map((issue) => t(issue)).join(' ')}</li>)}</ul><p>{t("登録内容は保持され、JSONバックアップに含まれます。")}</p></details>}
      <section className="inventory-panel form-card" id="inventory-content" aria-labelledby="inventory-title" tabIndex={-1}>
        <div className="section-heading inventory-heading">
          <div>
            <p className="section-kicker">{t('装飾品・護石')}</p>
            <h2 id="inventory-title">{t('所持品を登録')}</h2>
          </div>
          <div className="inventory-tools">
            <div className="save-status" role="status">
              <span className={`status-dot ${inventory.saveState !== 'saved' || needsRecovery ? 'attention' : ''}`} aria-hidden="true" />
              {inventory.saveState === 'saving' ? t('保存中…')
                : inventory.saveState === 'conflict' ? t('保存競合・未保存')
                : inventory.saveState === 'unsaved' ? t('未保存の変更あり')
                : needsRecovery ? t('保存データを確認してください')
                : inventory.loaded.status === 'unavailable' ? t('保存領域を利用できません')
                : inventory.profile ? t('このブラウザに保存済み') : t('変更は自動保存されます')}
            </div>
            <a className="backup-link" href="#backup">{t('バックアップ')}</a>
          </div>
        </div>
        <CategoryNavigation category={category} onChange={setCategory} catalog={catalog}
          profile={profile} summary={summary} />
        {loading ? (
          <p className="empty-state" role="status">{t('実カタログを読み込んでいます…')}</p>
        ) : !catalog ? (
          <CatalogUnavailable onRetry={reloadCatalogData} onLoad={(data) => {
            setCatalogResult({ status: 'ready', catalog: data })
            setLocalCatalog(true)
          }} />
        ) : category === 'appraisal_charms' ? (
          <AppraisalInventory catalog={catalog} alternate={alternateCatalog} profile={profile}
            favorites={inventory.marks.favorites} issues={appraisalIssues} disabled={!editable}
            query={appraisalQuery} onQuery={setAppraisalQuery} onEdit={openAppraisal}
            onDelete={(value) => setDialog({ kind: 'delete', value, revision: inventory.revision })}
            onFavorite={(id, enabled) => inventory.update((current) => current ?? emptyProfile, inventory.revision,
              false, (marks) => withMark(marks, 'favorites', id, enabled))} />
        ) : (
          <CatalogInventory key={category} category={category} catalog={catalog}
            alternate={alternateCatalog} profile={profile} disabled={!editable}
            zeroIds={inventory.marks.zero_decorations} revision={inventory.revision}
            filters={category === 'decorations' ? decorationFilters : fixedFilters}
            onFilter={category === 'decorations' ? setDecorationFilters : setFixedFilters}
            onQuantity={(...args) => updateQuantity(category, ...args)}
            undo={lastEdit?.kind === category && lastEdit.revision === inventory.revision
              ? { id: lastEdit.id, apply: undoQuantity } : null} />
        )}
      </section>
      <section className="backup-panel form-card" id="backup" tabIndex={-1} aria-labelledby="backup-title">
        <div>
          <p className="section-kicker">{t('保存と復元')}</p>
          <h2 id="backup-title">{t('大切な所持情報をバックアップ')}</h2>
          <p className="muted">{t('データは端末・ブラウザ・サイトの保存領域ごとに管理されます。ブラウザのデータ削除や端末変更に備え、定期的にJSONを保存してください。所持品の編集とJSON処理はブラウザ内で完結します。')}</p>
          {hasMarks && <p className="muted">{t('通常のJSONには所持情報だけが入ります。0個の確認状況とお気に入りも残す場合は、確認情報付きJSONを保存してください。')}</p>}
          {readingFile && <p role="status">{t('バックアップを検証しています…')}</p>}
          {importError && <p className="notice error" role="alert">{t(importError)}</p>}
        </div>
        <div className="backup-actions">
          <button className="primary" onClick={exportBackup} disabled={!inventory.profile}>{t('JSONをダウンロード')}</button>
          {hasMarks && <button type="button" onClick={exportWithMarks}>{t('確認情報付きJSONを保存')}</button>}
          <label className={`file-button ${!catalog || readingFile || inventory.saveState === 'saving' ? 'disabled' : ''}`}>
            {t('JSONから復元')}
            <input type="file" accept="application/json,.json" aria-label={t('復元するJSONファイル')}
              disabled={!catalog || readingFile || inventory.saveState === 'saving' || inventory.loaded.status === 'unavailable'}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void readBackup(file)
                event.target.value = ''
              }} />
          </label>
          {catalog && <SearchExport profile={profile} catalog={catalog} revision={inventory.revision}
            disabled={!inventory.profile || !editable || inventory.saveState !== 'saved'} />}
          {inventory.loaded.status === 'corrupt' && inventory.loaded.raw !== null &&
            <button onClick={() => downloadText(inventory.loaded.raw ?? '', `mhwilds-inventory-recovery-${new Date().toISOString().replaceAll(':', '-')}.json`)}>
              {t('元の保存データを退避')}
            </button>}
          <button className="text-button danger" disabled={inventory.saveState === 'saving' || inventory.loaded.status === 'unavailable' || !catalog}
            onClick={() => setDialog({ kind: 'reset', revision: inventory.revision })}>{t('所持情報を初期化')}</button>
        </div>
      </section>
      <details className="help-panel"><summary>{t("使い方・保存・連携について")}</summary><p className="muted">{t("装飾品と護石を登録すると、同じブラウザのスキルシミュレーターで所持情報を利用できます。")}</p><ol><li>{t("装飾品・固定護石の数量を入力します。0個は未所持です。固定護石も複数個の情報を保持します。")}</li><li>{t("鑑定護石はスキル名を選び、レベル・スロット・レア度を入力します。現在のルールに一致した個体を保存できます。")}</li><li>{t("上部のスキルシミュレーターへ移動し、「所持品を考慮する」を選ぶと、同じブラウザ内の所持情報を検索条件に利用します。")}</li><li>{t("カタログにないIDや検証できない護石は保存したまま警告します。現在の検索に適用できない場合があります。")}</li></ol><p>{t("JSONの統合は同じIDの所持数を加算せず、大きい方を採用します。同じ鑑定護石IDで能力が異なる場合は統合を中止します。別の個体IDは同じ能力でも別個体として扱います。")}</p><p>{t("保存競合やエラー時は未保存の内容をJSONで退避し、最新の保存データを読み込んでから統合してください。通常のJSONダウンロードに破損した元データは含まれません。")}</p></details>
      <footer className="page-footer">
        <a href={serviceRoutes().checker} aria-label={t('MHWILDS 所持品チェッカー ホーム')}>{t('MHWILDS 所持品チェッカー')}</a>
        <details><summary>{t("カタログ・保存情報")}</summary><dl><dt>{t("カタログ版")}</dt><dd>{catalog?.revision ?? t("未取得")}</dd><dt>{t("生成日時")}</dt><dd>{catalog?.generated_at ?? '—'}</dd><dt>{t("保存形式")}</dt><dd>InventoryProfile v1</dd><dt>{t("プロフィールID")}</dt><dd>{inventory.profile?.profile_id ?? t("未登録")}</dd><dt>{t("最終更新")}</dt><dd>{inventory.profile?.updated_at ?? '—'}</dd></dl><button onClick={reloadCatalogData}>{t("カタログを再読込み")}</button></details>
      </footer>
    </main>
    {actionError && <p className="notice error" role="alert">{t(actionError)}</p>}
    {dialog?.kind === 'appraisal' && catalog && (
      <AppraisalEditor title={dialog.title} initial={dialog.value} catalog={catalog}
        saved={profile.appraisal_charms.filter((item) => !invalidIds.has(item.instance_id))}
        stale={dialog.revision !== inventory.revision || !editable}
        onClose={() => { setDialog(null); setActionError('') }} onSave={saveAppraisal} />
    )}
    {dialog?.kind === 'delete' && (
      <Modal title={t('鑑定護石を削除')} onClose={() => setDialog(null)}>
        <p>{t('「{0}」（{1}個）を削除します。', dialog.value.label || dialog.value.instance_id, dialog.value.quantity)}</p>
        <p>{t('この操作は元に戻せません。必要に応じて先にJSONをダウンロードしてください。')}</p>
        <div className="dialog-actions">
          <button autoFocus onClick={() => setDialog(null)}>{t('キャンセル')}</button>
          <button className="danger-button" disabled={!editable || dialog.revision !== inventory.revision} onClick={() => {
            if (inventory.update((current) => {
              const base = current ?? emptyProfile
              return { ...base, appraisal_charms: base.appraisal_charms.filter((item) => item.instance_id !== dialog.value.instance_id) }
            }, dialog.revision)) setDialog(null)
          }}>{t('この鑑定護石を削除')}</button>
        </div>
      </Modal>
    )}
    {dialog?.kind === 'repair' && (
      <Modal title={t('確認情報だけを初期化')} onClose={() => setDialog(null)}>
        <p>{t('所持品はそのまま残し、破損した確認状況とお気に入りを退避して初期化します。')}</p>
        <div className="dialog-actions">
          <button autoFocus onClick={() => setDialog(null)}>{t('キャンセル')}</button>
          <button className="danger-button" disabled={blocked || dialog.revision !== inventory.revision || !inventory.profile}
            onClick={() => {
              if (inventory.profile && inventory.update(() => profile, dialog.revision, true, emptyMarks)) setDialog(null)
            }}>{t('退避して確認情報を初期化')}</button>
        </div>
      </Modal>
    )}
    {dialog?.kind === 'reset' && (
      <Modal title={t('所持情報を初期化')} onClose={() => setDialog(null)}>
        <p>{t('装飾品 {0}種類、固定護石 {1}種類、鑑定護石 {2}個体の登録を削除します。',
          profile.decorations.length, profile.fixed_charms.length, profile.appraisal_charms.length)}</p>
        {hasMarks && <p>{t('0個の確認状況とお気に入りも削除します。')}</p>}
        <p>{t('先にJSONをダウンロードしてください。破損した元データは復旧用に保持されます。')}</p>
        <div className="dialog-actions">
          <button autoFocus onClick={() => setDialog(null)}>{t('キャンセル')}</button>
          {backupActions()}
          <button className="danger-button" disabled={dialog.revision !== inventory.revision || blocked} onClick={() => {
            if (inventory.update((current) => ({
              ...(current ?? emptyProfile), catalog_revision: catalog?.revision ?? null,
              decorations: [], fixed_charms: [], appraisal_charms: [],
            }), dialog.revision, needsRecovery, emptyMarks)) setDialog(null)
          }}>{t('登録をすべて初期化')}</button>
        </div>
      </Modal>
    )}
    {dialog?.kind === 'reload' && (
      <Modal title={t('最新の保存データを読込み')} onClose={() => setDialog(null)}>
        <p>{t('この画面にある未保存の変更は失われます。先にJSONへ退避してから読み込んでください。')}</p>
        <div className="dialog-actions">
          <button autoFocus onClick={() => setDialog(null)}>{t('キャンセル')}</button>
          {backupActions()}
          <button className="primary" onClick={() => { inventory.reload(); setDialog(null) }}>
            {t('保存データを読み込む')}
          </button>
        </div>
      </Modal>
    )}
    {dialog?.kind === 'import' && catalog && (
      <ImportDialog preview={dialog.preview} catalog={catalog} hasMarks={hasMarks} recovery={needsRecovery}
        stale={dialog.revision !== inventory.revision || dialog.catalogRevision !== catalog.revision}
        disabled={blocked || loading || inventory.saveState === 'saving'}
        onClose={() => setDialog(null)} onApply={(next, marks) => {
          if (inventory.update(() => next, dialog.revision, needsRecovery, () => marks)) setDialog(null)
        }} />
    )}
  </>
}
