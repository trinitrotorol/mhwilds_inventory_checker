// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { assertProductionChunk } from './productionGuard'

describe('production guard', () => {
  it('allows app modules and unrelated paths', () => {
    expect(() => assertProductionChunk(['/checkout/src/App.tsx', '/checkout/src/domain/marks.ts'], 'inventory')).not.toThrow()
  })

  it.each([
    '/checkout/src/test/domain-fixtures.ts',
    'C:\\checkout\\src\\variants\\DecorationPreview.tsx?import',
    '/checkout/src/components/QuantityEditor.test.tsx',
  ])('rejects development module %s even in a lazy chunk', (id) => {
    expect(() => assertProductionChunk([id], '')).toThrow(/Development module/)
  })

  it.each(['__demo', '__variant', 'test:attack-jewel'])('rejects leaked development token %s', (token) => {
    expect(() => assertProductionChunk([], token)).toThrow(/Demo route/)
  })
})
