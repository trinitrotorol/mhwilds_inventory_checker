export type Count = number | null

export type Decoration = {
  name: string
  skill: string
  slot: 1 | 2 | 3
  tone: 'jade' | 'sky' | 'sun' | 'lilac' | 'coral'
  count: Count
}

// Intentionally fictional, for this development-only comparison and its tests.
export const examples: Decoration[] = [
  { name: '翠風珠', skill: '若葉の追い風', slot: 2, tone: 'jade', count: 3 },
  { name: '星凪珠', skill: '星明かりの守り', slot: 3, tone: 'lilac', count: null },
  { name: '灯火珠', skill: '灯火の余韻', slot: 1, tone: 'sun', count: 0 },
  { name: '霧渡珠', skill: '朝霧の歩み', slot: 2, tone: 'sky', count: 12 },
  { name: '朱羽珠', skill: '夕焼けの羽衣', slot: 1, tone: 'coral', count: 1 },
  { name: '月紡珠', skill: '三日月のしらべ', slot: 3, tone: 'lilac', count: null },
  { name: '深森珠', skill: '木漏れ日の息吹', slot: 2, tone: 'jade', count: 5 },
  { name: '陽砂珠', skill: '砂時計の祝福', slot: 1, tone: 'sun', count: 0 },
  { name: '波音珠', skill: '潮騒のこだま', slot: 2, tone: 'sky', count: null },
  { name: '紅霞珠', skill: '茜空の残光', slot: 3, tone: 'coral', count: 2 },
  { name: '銀露珠', skill: '露草のきらめき', slot: 1, tone: 'sky', count: null },
  { name: '青嵐珠', skill: '青葉の旋風', slot: 3, tone: 'jade', count: 4 },
]

export function statusOf(count: Count) {
  if (count === null) return '未確認'
  return count === 0 ? '未所持' : '所持'
}

export function parseCount(value: string): Count | undefined {
  const normalized = value.trim().normalize('NFKC')
  if (normalized === '') return null
  return /^[0-9]{1,3}$/.test(normalized) ? Number(normalized) : undefined
}

export type EditorProps = {
  items: Decoration[]
  change: (item: Decoration, count: Count) => void
}
