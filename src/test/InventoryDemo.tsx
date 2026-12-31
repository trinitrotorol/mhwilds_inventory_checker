import { useState, type ReactNode } from 'react'
import { parseCatalog, type CheckerCatalog } from '../domain'
import { createInventoryStore } from '../storage'
import { useLocale } from '../i18n/context'
import type { EnglishNames } from '../i18n/names'
import { syntheticCatalog } from './domain-fixtures'

// Explicit development preview only. No request, fallback or writes to the shared inventory.
function createDemo() {
  const data = syntheticCatalog()
  data.skills[0]!.display_name = '若葉の追い風'
  data.skills[1]!.display_name = '星明かりの守り'
  data.decorations[0]!.display_name = '翠風珠'
  data.decorations[1]!.display_name = '星凪珠'
  data.decorations.push(
    { decoration_id: 'test:mist', display_name: '霧渡珠', required_slot: { kind: 'weapon', level: 2 }, skills: [{ skill_id: 'test:attack', level: 2 }] },
    { decoration_id: 'test:moon', display_name: '月紡珠', required_slot: { kind: 'armor', level: 3 }, skills: [{ skill_id: 'test:defense', level: 3 }] },
  )
  data.fixed_charms[0]!.display_name = '星凪の護石Ⅰ'
  data.fixed_charms.push(
    { equipment_id: 'test:star-2', display_name: '星凪の護石Ⅱ', skills: [{ skill_id: 'test:defense', level: 2 }], slots: [] },
    { equipment_id: 'test:wind', display_name: '翠風の護石', skills: [{ skill_id: 'test:attack', level: 1 }], slots: [{ kind: 'weapon', level: 1 }] },
  )
  data.appraisal_charm_skill_groups.push({ group_id: 'test:strong', skills: [{ skill_id: 'test:attack', level: 2 }] })
  data.appraisal_charm_patterns[1] = {
    pattern_id: 'test:enhanced', rarity: 8, skill_group_ids: ['test:strong', 'test:group'],
    slots: [{ kind: 'weapon', level: 1 }, { kind: 'armor', level: 3 }],
  }
  const catalog: CheckerCatalog = parseCatalog(data)
  const names: EnglishNames = {
    schema_version: 1, locale: 'en',
    names: {
      skills: { 'test:attack': 'Spring Breeze', 'test:defense': 'Starlight Guard', 'test:set': 'Test Series' },
      decorations: { 'test:attack-jewel': 'Breeze Jewel', 'test:defense-jewel': 'Starlight Jewel', 'test:mist': 'Mist Jewel', 'test:moon': 'Moon Jewel' },
      equipment: { 'test:fixed-charm': 'Starlight Charm I', 'test:star-2': 'Starlight Charm II', 'test:wind': 'Breeze Charm' },
    },
  }
  const store = createInventoryStore({
    storage: {
      getItem: (key) => sessionStorage.getItem(`demo.${key}`),
      setItem: (key, value) => sessionStorage.setItem(`demo.${key}`, value),
      removeItem: (key) => sessionStorage.removeItem(`demo.${key}`),
    },
    locks: null,
  })
  return {
    store,
    catalogLoader: { load: async () => ({ catalog, status: 'ready' as const }), dispose: () => {} },
    namesLoader: async () => names,
  }
}

export default function InventoryDemo({ children }: {
  children: (props: ReturnType<typeof createDemo>) => ReactNode
}) {
  const [demo] = useState(createDemo)
  const { locale } = useLocale()
  return (
    <>
      <div style={{ background: '#162c4e', color: 'white', padding: '0.375rem 0.5rem', fontSize: '0.875rem', textAlign: 'center' }}>
        {locale === 'ja'
          ? '開発デモ · 架空データはこのタブ専用'
          : 'Demo · Fictional items saved only in this tab.'}
      </div>
      {children(demo)}
    </>
  )
}
