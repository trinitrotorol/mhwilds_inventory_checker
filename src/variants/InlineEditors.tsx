import { useId, useState } from 'react'
import { parseCount, statusOf, type Count, type Decoration, type EditorProps } from './examples'
import { Icon, Jewel } from './Marks'

function Status({ count }: { count: Count }) {
  const label = statusOf(count)
  return (
    <span className="ic-status" data-status={label}>
      {label === '所持' ? <Icon name="check" /> : <span aria-hidden="true">{count === null ? '?' : '−'}</span>}
      {label}
    </span>
  )
}

function CountField({ item, change }: Pick<EditorProps, 'change'> & { item: Decoration }) {
  const [draft, setDraft] = useState<string>()
  const errorId = useId()
  const value = draft ?? String(item.count ?? '')
  const count = parseCount(value)

  return (
    <div className="ic-field">
      <input type="text" inputMode="numeric" autoComplete="off" placeholder="—" value={value}
        aria-label={`${item.name}の所持数`}
        aria-invalid={count === undefined}
        aria-describedby={count === undefined ? errorId : undefined}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Escape') setDraft(undefined)
          if (event.key === 'Enter' && count !== undefined) event.currentTarget.blur()
        }}
        onBlur={() => {
          if (count === undefined || draft === undefined) return
          change(item, count)
          setDraft(undefined)
        }} />
      {count === undefined && (
        <span id={errorId} role="alert">0〜999の整数を入力してください</span>
      )}
    </div>
  )
}

export function CompactTable({ items, change }: EditorProps) {
  return (
    <table className="ic-table" aria-label="装飾品の所持数">
      <thead>
        <tr>
          <th scope="col">装飾品</th>
          <th scope="col" className="ic-wide">スキル</th>
          <th scope="col" className="ic-wide">スロット</th>
          <th scope="col">状態</th>
          <th scope="col">所持数</th>
        </tr>
      </thead>
      <tbody>
        {items.map((item) => (
          <tr key={item.name}>
            <th scope="row">
              <div className="ic-identity">
                <Jewel tone={item.tone} />
                <div>{item.name}<span className="ic-narrow">【{item.slot}】</span>
                  <small className="ic-narrow">{item.skill}</small>
                </div>
              </div>
            </th>
            <td className="ic-wide">{item.skill}</td>
            <td className="ic-wide"><span className="ic-slot">{item.slot}</span></td>
            <td><Status count={item.count} /></td>
            <td><CountField key={item.count} item={item} change={change} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ThumbList({ items, change }: EditorProps) {
  return (
    <ul className="ic-thumb" aria-label="装飾品の所持数">
      {items.map((item) => (
        <li key={item.name}>
          <div className="ic-identity">
            <Jewel tone={item.tone} />
            <div>
              <strong>{item.name}<span className="ic-slot">【{item.slot}】</span></strong>
              <small>{item.skill}</small>
            </div>
          </div>
          <Status count={item.count} />
          <div className="ic-stepper">
            <button type="button" disabled={item.count === 0}
              aria-label={item.count === null ? `${item.name}を0個にする` : `${item.name}を1個減らす`}
              onClick={() => change(item, item.count === null ? 0 : item.count - 1)}>
              {item.count === null ? '0個' : <Icon name="minus" />}
            </button>
            <CountField key={item.count} item={item} change={change} />
            <button type="button" disabled={item.count === 999}
              aria-label={`${item.name}を1個増やす`}
              onClick={() => change(item, (item.count ?? 0) + 1)}>
              <Icon name="plus" />
            </button>
          </div>
        </li>
      ))}
    </ul>
  )
}
