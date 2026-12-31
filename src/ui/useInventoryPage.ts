import { useLayoutEffect, useRef, useState } from 'react'

// Page only the filtered, sorted list. Catalog totals and exports always use the full inventory.
export function useInventoryPage(count: number, editingIndex = -1) {
  const [limit, setLimit] = useState(20)
  const [requested, setRequested] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const moving = useRef(false)
  const size = limit || Math.max(count, 1)
  const pages = Math.max(1, Math.ceil(count / size))
  // A translation or a concurrent sort can move the row while a quantity is being typed.
  const current = editingIndex >= 0 ? Math.floor(editingIndex / size) : Math.min(requested, pages - 1)
  const start = current * size
  const end = Math.min(start + size, count)

  useLayoutEffect(() => {
    if (!moving.current) return
    moving.current = false
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView?.({ block: 'start' })
  }, [current])

  function move(next: number) {
    if (next < 0 || next >= pages || next === current) return
    moving.current = true
    setRequested(next)
  }

  const page = {
    limit, current, start, end, pages, move,
    keepCurrent: () => setRequested(current),
    first: () => setRequested(0),
    resize: (value: number) => { setLimit(value); setRequested(0) },
  }
  return { page, heading }
}

export type InventoryPage = ReturnType<typeof useInventoryPage>['page']
