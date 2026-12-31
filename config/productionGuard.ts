import type { Plugin } from 'vite'

// Check the actual output modules, including lazy chunks. The checker must be usable
// only with the host's catalog or a catalog explicitly opened by the user.
export function assertProductionChunk(ids: string[], code: string) {
  for (const id of ids) {
    const path = id.replaceAll('\\', '/').split('?')[0] ?? ''
    if (/(?:^|\/)src\/(?:test|variants)\//.test(path) || /\.(?:spec|test)\.[jt]sx?$/.test(path)) {
      throw new Error(`Development module in production build: ${path}`)
    }
  }
  if (/__demo\b|__variant\b|test:attack-jewel|test:defense-jewel/.test(code)) {
    throw new Error('Demo route or synthetic inventory found in production build')
  }
}

export function productionGuard(): Plugin {
  return {
    name: 'checker-production-guard',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'chunk') assertProductionChunk(Object.keys(output.modules), output.code)
      }
    },
  }
}
