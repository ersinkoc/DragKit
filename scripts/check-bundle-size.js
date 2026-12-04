/**
 * Bundle Size Check Script
 *
 * Measures what a consumer downloads for each entry point: the ESM entry plus
 * every shared chunk it imports statically (gzipped together). Chunks that are
 * only loaded with `import()` (e.g. auto-scroll for `autoScroll: true`) are
 * reported separately and not counted.
 */

import { readFileSync } from 'fs'
import { gzipSync } from 'zlib'
import { fileURLToPath } from 'url'
import { dirname, join, resolve } from 'path'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)
const rootDir = join(__dirname, '..')

const files = [
  // 9.5 KB since errors from user callbacks are reported (the core was 8.98 KB of 9 KB)
  { name: 'Core', path: join(rootDir, 'dist/index.js'), limit: 9.5 * 1024 },
  { name: 'Plugins', path: join(rootDir, 'dist/plugins/index.js'), limit: 15 * 1024 },
  { name: 'React Adapter', path: join(rootDir, 'dist/react/index.js'), limit: 14 * 1024 },
  { name: 'Vue Adapter', path: join(rootDir, 'dist/vue/index.js'), limit: 11 * 1024 },
  { name: 'Svelte Adapter', path: join(rootDir, 'dist/svelte/index.js'), limit: 11 * 1024 },
]

const staticImport = /(?:from|import)\s*["'](\.{1,2}\/[^"']+)["']/g
const dynamicImport = /import\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g

/** The entry and its statically imported chunks, in a stable order. */
function graph(entry, seen = new Set()) {
  if (seen.has(entry)) return seen
  seen.add(entry)
  const source = readFileSync(entry, 'utf8').replace(dynamicImport, '')
  for (const [, specifier] of source.matchAll(staticImport)) {
    graph(resolve(dirname(entry), specifier), seen)
  }
  return seen
}

function lazyChunks(paths) {
  const lazy = new Set()
  for (const path of paths) {
    for (const [, specifier] of readFileSync(path, 'utf8').matchAll(dynamicImport)) {
      lazy.add(resolve(dirname(path), specifier))
    }
  }
  return lazy
}

console.log('\n📦 Bundle Size Report (entry + static chunks, gzip)\n')
console.log('─'.repeat(60))

let hasError = false

for (const { name, path, limit } of files) {
  let paths
  try {
    paths = [...graph(path)]
  } catch (error) {
    hasError = true
    console.log(`❌ ${name.padEnd(20)} cannot read ${path}: ${error.message}`)
    continue
  }
  const size = gzipSync(Buffer.concat(paths.map((file) => readFileSync(file)))).length
  const sizeKB = (size / 1024).toFixed(2)
  const limitKB = String(limit / 1024)
  const percentage = ((size / limit) * 100).toFixed(1)

  const status = size <= limit ? '✅' : '❌'
  const color = size <= limit ? '\x1b[32m' : '\x1b[31m'
  const reset = '\x1b[0m'

  console.log(
    `${status} ${name.padEnd(20)} ${color}${sizeKB.padStart(8)} KB${reset} / ${limitKB} KB (${percentage}%)`
  )
  for (const lazy of lazyChunks(paths)) {
    const lazySize = gzipSync(
      Buffer.concat([...graph(lazy)].map((file) => readFileSync(file)))
    ).length
    console.log(
      `   + on demand ${lazy.slice(rootDir.length + 1).padEnd(32)} ${(lazySize / 1024).toFixed(2)} KB`
    )
  }

  if (size > limit) {
    hasError = true
    console.log(`   ⚠️  Exceeds limit by ${((size - limit) / 1024).toFixed(2)} KB`)
  }
}

console.log('─'.repeat(60))

if (hasError) {
  console.error('\n❌ Bundle size check failed!\n')
  process.exit(1)
} else {
  console.log('\n✅ All bundle sizes are within limits!\n')
  process.exit(0)
}
