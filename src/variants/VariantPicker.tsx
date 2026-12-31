import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import './picker.css'

const options = [
  { key: 'table', label: '一覧表' },
  { key: 'thumb', label: '片手操作リスト' },
  { key: 'sequence', label: '連続入力' },
] as const
type Variant = (typeof options)[number]['key']
const param = '__variant'
const axis = '入力欄の配置'

function readVariant(): Variant {
  const key = new URLSearchParams(location.search).get(param)
  return options.find((item) => item.key === key)?.key ?? 'table'
}

function variantUrl(key: Variant) {
  const url = new URL(location.href)
  url.searchParams.set(param, key)
  return url
}

export function VariantPicker({ children }: { children: (key: Variant) => ReactNode }) {
  const [active, setActive] = useState(readVariant)
  const [hidden, setHidden] = useState(false)
  const list = useRef<HTMLElement>(null)

  function switchTo(key: Variant) {
    if (readVariant() === key) return
    history.pushState(history.state, '', variantUrl(key))
    setActive(readVariant())
  }

  useEffect(() => {
    function sync() {
      const key = readVariant()
      const url = variantUrl(key)
      if (url.href !== location.href) history.replaceState(history.state, '', url)
      setActive(key)
    }

    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.isComposing) return
      const target = event.target
      if (target instanceof HTMLElement &&
        (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"], [contenteditable=""]'))) return

      if (event.key.toLowerCase() === 'h') {
        if (!event.repeat) setHidden((value) => !value)
        return
      }
      const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
      if (!forward && event.key !== 'ArrowLeft' && event.key !== 'ArrowUp') return

      event.preventDefault()
      const index = options.findIndex((item) => item.key === readVariant())
      const next = options[(index + (forward ? 1 : -1) + options.length) % options.length]
      if (next) switchTo(next.key)
    }

    sync()
    window.addEventListener('popstate', sync)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('popstate', sync)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  useLayoutEffect(() => {
    const nav = list.current
    const button = nav?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    if (!nav || !button || hidden || !nav.clientHeight) return
    if (nav.contains(document.activeElement)) button.focus({ preventScroll: true })
    // Scroll only the picker. The item being compared stays at the same page offset.
    const top = button.offsetTop - 6
    const bottom = button.offsetTop + button.offsetHeight + 6
    if (top < nav.scrollTop) nav.scrollTop = top
    else if (bottom > nav.scrollTop + nav.clientHeight) nav.scrollTop = bottom - nav.clientHeight
  }, [active, hidden])

  return (
    <div className="variant-page" data-hide-picker={hidden}>
      <div className="variant-layout">
        <nav className="variant-picker" aria-label="入力案の切り替え" ref={list}>
          <div className="variant-picker-group" role="group" aria-labelledby="variants-structure">
            <span className="variant-picker-heading" id="variants-structure">
              <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none"
                stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v4a3 3 0 0 0 3 3h7M10 7l3 3-3 3" />
              </svg>
              {axis}
            </span>
            {options.map(({ key, label }) => (
              <button type="button" key={key} data-variant={key}
                aria-pressed={active === key} onClick={() => switchTo(key)}>
                {label}
              </button>
            ))}
          </div>
        </nav>
        <div className="variant-picker-select">
          <select aria-label="入力案" value={active} onChange={(event) => {
            const item = options.find(({ key }) => key === event.target.value)
            if (item) switchTo(item.key)
          }}>
            <optgroup label={axis}>
              {options.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            </optgroup>
          </select>
          <svg aria-hidden="true" viewBox="0 0 16 16" width="12" height="12" fill="none"
            stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </div>
        <main className="variant-stage">{children(active)}</main>
      </div>
    </div>
  )
}
