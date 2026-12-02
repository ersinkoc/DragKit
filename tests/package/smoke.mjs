// Runs against the installed archive in plain Node (no DOM).
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

// Importing every entry must not touch window/document (server-side rendering).
assert.equal(typeof globalThis.document, 'undefined')
const core = await import('@oxog/dragkit')
const plugins = await import('@oxog/dragkit/plugins')
const react = await import('@oxog/dragkit/react')
await import('@oxog/dragkit/vue')
const svelte = await import('@oxog/dragkit/svelte')

const manifest = createRequire(import.meta.url)('@oxog/dragkit/package.json')
assert.equal(core.version, manifest.version)
assert.deepEqual(core.arrayMove(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
assert.equal(typeof react.DragProvider, 'function')
assert.equal(typeof plugins.keyboardSensor, 'function')

// A minimal document is enough to create a kernel without any element.
globalThis.document = { addEventListener() {}, removeEventListener() {} }
const kernel = await core.createDragKit()
assert.deepEqual(
  kernel.listPlugins().map((p) => p.name),
  [
    'drag-manager',
    'drop-manager',
    'collision-detector',
    'pointer-sensor',
    'touch-sensor',
    'sortable-engine',
  ]
)
// Entry points share one copy of the kernel: adapters create the same class.
const store = svelte.createDragKitStore()
const shared = await store.ready
assert.ok(shared instanceof core.DragKitKernel, 'svelte adapter kernel is a core DragKitKernel')
// Plugins from the plugins entry run inside a core kernel.
const withPlugins = await core.createDragKit({
  plugins: [plugins.autoScroll(), plugins.constraints()],
})
assert.ok(withPlugins.getPlugin('auto-scroll'))
store.destroy()
await kernel.destroy()
await withPlugins.destroy()
console.log('ESM smoke ok')
