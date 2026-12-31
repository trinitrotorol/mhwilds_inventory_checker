import { useState } from 'react'
import { examples, statusOf, type Count, type Decoration } from './examples'
import { CompactTable, ThumbList } from './InlineEditors'
import { Crest, Icon } from './Marks'
import { SequenceEditor } from './SequenceEditor'
import { VariantPicker } from './VariantPicker'
import './inventory.css'

const filters = ['すべて', '所持', '未所持', '未確認'] as const
const hints = {
  table: '所持数を直接入力します。空欄は未確認、0は未所持です。',
  thumb: '＋と−で調整できます。数字をタップして直接入力もできます。',
  sequence: '個数を選ぶと次へ進みます。直接入力してEnterでも確定できます。',
}

export default function DecorationPreview({ title }: { title: string }) {
  const [versions, setVersions] = useState([examples])
  const [filter, setFilter] = useState<(typeof filters)[number]>('すべて')
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState<string | null>('')
  const [notice, setNotice] = useState('')
  const all = versions.at(-1) ?? examples
  const confirmed = all.filter((item) => item.count !== null).length
  const term = query.trim().normalize('NFKC')
  const matches = all.filter((item) => item.name.includes(term) || item.skill.includes(term))
  const items = matches.filter((item) => filter === 'すべて' || statusOf(item.count) === filter)

  function change(item: Decoration, count: Count) {
    if (item.count === count) return
    const updated = all.map((row) => row === item ? { ...row, count } : row)
    setVersions([...versions, updated])
    setNotice(`${item.name}を${count === null ? '未確認' : `${count}個`}に変更しました`)
  }

  function undo() {
    const previous = versions.at(-2)
    if (!previous) return
    const restored = previous.find((row, index) => row !== all[index])
    if (!restored) return
    setVersions(versions.slice(0, -1))
    setCursor(restored.name)
    setNotice(`${restored.name}の変更を元に戻しました`)
  }

  return (
    <VariantPicker>
      {(active) => (
        <div className="ic-inventory">
          <header className="ic-header">
            <h1><Crest />{title}</h1>
            <p>架空データ使用 · 再読み込みでリセット</p>
          </header>
          <section aria-labelledby="decoration-title">
            <div className="ic-overview">
              <h2 id="decoration-title">装飾品の所持数</h2>
              <div className="ic-progress">
                <span>確認済み</span>
                <strong>{confirmed} <span>/ {all.length} 種</span></strong>
                <progress aria-label="確認済みの装飾品" value={confirmed} max={all.length} />
              </div>
            </div>
            <div className="ic-tools">
              <div className="ic-search">
                <Icon name="search" />
                <input type="search" placeholder="装飾品名・スキルで検索" aria-label="装飾品名・スキルで検索"
                  value={query} onChange={(event) => {
                    setQuery(event.target.value)
                    setCursor('')
                  }} />
                {query && (
                  <button type="button" aria-label="検索をクリア" onClick={() => {
                    setQuery('')
                    setCursor('')
                  }}>
                    <Icon name="clear" />
                  </button>
                )}
              </div>
              <div className="ic-filters" role="group" aria-label="所持状況">
                {filters.map((name) => (
                  <button key={name} type="button" aria-pressed={filter === name} onClick={() => {
                    setFilter(name)
                    setCursor('')
                  }}>
                    {name}
                    <span>{name === 'すべて' ? matches.length : matches.filter((item) => statusOf(item.count) === name).length}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="ic-guidance">
              <p>{hints[active]}</p>
              <button type="button" onClick={undo} disabled={versions.length < 2}>
                <Icon name="undo" />元に戻す
              </button>
            </div>
            <span className="ic-reader" role="status">{notice}</span>
            {items.length === 0 ? (
              <div className="ic-empty">
                <p>条件に合う装飾品がありません。</p>
                <button type="button" onClick={() => {
                  setQuery('')
                  setFilter('すべて')
                  setCursor('')
                }}>すべて表示</button>
              </div>
            ) : active === 'table' ? (
              <CompactTable items={items} change={change} />
            ) : active === 'thumb' ? (
              <ThumbList items={items} change={change} />
            ) : (
              <SequenceEditor items={items} change={change} cursor={cursor} move={setCursor} />
            )}
          </section>
        </div>
      )}
    </VariantPicker>
  )
}
