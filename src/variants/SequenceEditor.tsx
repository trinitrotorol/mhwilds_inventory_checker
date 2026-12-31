import { useRef, useState } from 'react'
import { parseCount, type Count, type EditorProps } from './examples'
import { Icon, Jewel } from './Marks'

type SequenceProps = EditorProps & {
  cursor: string | null
  move: (name: string | null) => void
}

export function SequenceEditor({ items, change, cursor, move }: SequenceProps) {
  const [draft, setDraft] = useState<{ name: string, value: string }>()
  const input = useRef<HTMLInputElement>(null)
  const entry = useRef<HTMLElement>(null)
  const index = Math.max(0, items.findIndex((item) => item.name === cursor))
  const current = cursor === null ? undefined : items[index]
  const previous = items[index - 1]
  const next = items[index + 1]
  const value = draft && draft.name === current?.name ? draft.value : ''
  const quantity = parseCount(value)

  function goTo(name: string | null) {
    setDraft(undefined)
    move(name)
  }

  function confirm(count: Count) {
    if (!current) return
    change(current, count)
    goTo(next?.name ?? null)
  }

  return (
    <div className="ic-sequence">
      <section className="ic-entry" aria-label="個数を入力" tabIndex={-1} ref={entry}>
        {current ? (
          <>
            <div className="ic-position">
              <button type="button" disabled={!previous} onClick={() => previous && goTo(previous.name)}>
                <Icon name="previous" />前へ
              </button>
              <span>{index + 1} / {items.length}</span>
              <button type="button" onClick={() => goTo(next?.name ?? null)}>
                {next ? 'スキップ' : '終了'}<Icon name="next" />
              </button>
            </div>
            <div className="ic-focus" aria-live="polite" aria-atomic="true">
              <Jewel tone={current.tone} />
              <div>
                <h3>{current.name}<span className="ic-slot">【{current.slot}】</span></h3>
                <p>{current.skill}</p>
              </div>
              <strong>{current.count === null ? '未確認' : `${current.count} 個`}</strong>
            </div>
            <div className="ic-pad" role="group" aria-label="個数を選んで次へ">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((count) => (
                <button type="button" key={count} aria-label={`${count}個で確定`}
                  onClick={() => confirm(count)}>{count}</button>
              ))}
            </div>
            <form onSubmit={(event) => {
              event.preventDefault()
              if (quantity == null) return
              confirm(quantity)
              input.current?.focus({ preventScroll: true })
            }}>
              <input type="text" inputMode="numeric" ref={input} placeholder="個数"
                value={value} onChange={(event) => setDraft({ name: current.name, value: event.target.value })}
                aria-label={`${current.name}の所持数`} aria-invalid={quantity === undefined}
                aria-describedby={quantity === undefined ? 'sequence-error' : undefined}
                onKeyDown={(event) => {
                  if (!event.nativeEvent.isComposing && event.key === 'Escape') setDraft(undefined)
                }} />
              <button className="ic-submit" type="submit" disabled={quantity == null}>
                {next ? '確定して次へ' : '確定して終了'}<Icon name="arrow" />
              </button>
              {quantity === undefined && (
                <span id="sequence-error" role="alert">0〜999の整数を入力してください</span>
              )}
            </form>
            <div className="ic-following">
              <button type="button" disabled={current.count === null} onClick={() => confirm(null)}>
                未確認に戻す
              </button>
              {next && <span>次は {next.name}</span>}
            </div>
          </>
        ) : (
          <div className="ic-finish" role="status">
            <h3>最後の装飾品まで進みました</h3>
            <button type="button" onClick={() => goTo(items[0]?.name ?? '')}>先頭から見直す</button>
          </div>
        )}
      </section>

      <section className="ic-order" aria-label="入力順">
        <h3>入力順</h3>
        <ol>
          {items.map((item, number) => (
            <li key={item.name}>
              <button type="button" aria-current={current === item ? 'step' : undefined}
                onClick={() => {
                  goTo(item.name)
                  entry.current?.focus({ preventScroll: true })
                  entry.current?.scrollIntoView({ block: 'nearest' })
                }}>
                <span>{String(number + 1).padStart(2, '0')}</span>
                <Jewel tone={item.tone} />
                {item.name}
                <span>{item.count === null ? '未確認' : `${item.count}個`}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}
