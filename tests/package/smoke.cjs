// CommonJS consumers get real CommonJS for every entry.
const assert = require('node:assert/strict')

const core = require('@oxog/dragkit')
const plugins = require('@oxog/dragkit/plugins')
const react = require('@oxog/dragkit/react')
const vue = require('@oxog/dragkit/vue')
const svelte = require('@oxog/dragkit/svelte')
const { version } = require('@oxog/dragkit/package.json')

assert.equal(core.version, version)
assert.equal(typeof core.createDragKit, 'function')
assert.equal(typeof plugins.snapGrid, 'function')
assert.equal(typeof react.useSortable, 'function')
assert.equal(typeof vue.createDragKitPlugin, 'function')
assert.equal(typeof svelte.sortableItem, 'function')

globalThis.document = {
  addEventListener() {},
  removeEventListener() {},
  createElement: () => ({ setAttribute() {}, style: {}, remove() {} }),
  body: { appendChild() {} },
}
core
  .createDragKit({ autoScroll: true, sensors: ['pointer', 'keyboard'] })
  .then(async (kernel) => {
    const names = kernel.listPlugins().map((plugin) => plugin.name)
    assert.ok(names.includes('auto-scroll'), 'autoScroll option loads the plugin in CommonJS')
    assert.ok(
      names.includes('keyboard-sensor'),
      "sensors: ['keyboard'] loads the plugin in CommonJS"
    )
    await kernel.destroy()
    console.log('CJS smoke ok')
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
