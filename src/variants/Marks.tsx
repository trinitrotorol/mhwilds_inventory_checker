import type { Decoration } from './examples'

const paths = {
  search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM16 16l5 5',
  undo: 'M9 5 3 11l6 6M3 11h11c5 0 7 3 7 8',
  clear: 'm6 6 12 12M18 6 6 18',
  check: 'm4.5 12.5 5 5 10-11',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  previous: 'm14 5-7 7 7 7',
  next: 'm10 5 7 7-7 7',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  )
}

export function Crest() {
  return (
    <svg className="ic-crest" viewBox="0 0 44 44" width="38" height="38" fill="none"
      stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M22 2 38 21 22 42 6 21Z M14 7 2 21l12 15M30 7l12 14-12 15" />
      <path d="m22 9 4 9 7 3-7 3-4 11-4-11-7-3 7-3Z" fill="currentColor" />
      <path d="m22 15 3 6-3 7-3-7Z" stroke="none" fill="#142d24" />
    </svg>
  )
}

export function Jewel({ tone }: Pick<Decoration, 'tone'>) {
  return (
    <svg className={`ic-jewel ic-${tone}`} width="36" height="36" viewBox="0 0 40 40"
      fill="currentColor" aria-hidden="true">
      <path d="M20 1 36 11v17L20 39 4 28V11Z" fill="#08130f" stroke="currentColor" opacity=".72" />
      <path d="M20 4 33 12v15L20 36 7 27V12Z" />
      <path d="M20 4v7l-8 5-5-4Z" fill="#fff" opacity=".78" />
      <path d="m20 4 13 8-5 4-8-5Z" fill="#fff" opacity=".32" />
      <path d="m7 12 5 4v8l-5 3Z" fill="#fff" opacity=".15" />
      <path d="m33 12-5 4v8l5 3Z" fill="#001219" opacity=".42" />
      <path d="m7 27 5-3 8 5v7Z" fill="#021319" opacity=".4" />
      <path d="m20 36 13-9-5-3-8 5Z" fill="#031712" opacity=".62" />
      <path d="m20 11 8 5v8l-8 5-8-5v-8Z" fill="#062524" opacity=".22" />
      <path d="m12 16 8-5-5 8-3 5Z" fill="white" opacity=".64" />
      <path d="M20 11v18l8-5v-8Z" fill="#171636" opacity=".19" />
    </svg>
  )
}
