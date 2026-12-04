/**
 * Svelte adapter regression tests: actions and stores with a real kernel.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { get } from 'svelte/store'
import {
  createDragKitStore,
  createSortableStore,
  draggable,
  droppable,
  sortableItem,
  type DragKitStore,
} from '../../src/adapters/svelte'
import { key, layout, pointer } from '../helpers/dom'

let store: DragKitStore | null = null

afterEach(() => {
  store?.destroy()
  store = null
  document.body.innerHTML = ''
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 10))

function el(id: string, left: number, top: number): HTMLElement {
  const node = document.createElement('div')
  node.id = id
  document.body.appendChild(node)
  return layout(node, { left, top, width: 100, height: 40 })
}

describe('Svelte adapter', () => {
  it('registers actions that run right after createDragKitStore (README order)', async () => {
    store = createDragKitStore()
    const dragNode = el('drag', 0, 0)
    const dropNode = el('drop', 200, 0)
    draggable(dragNode, { id: 'item-1' })
    droppable(dropNode, { id: 'zone-1' })
    await settle()
    const kernel = store.getKernel()!
    expect(kernel.getDraggable('item-1')).toBeDefined()
    expect(kernel.getDroppable('zone-1')).toBeDefined()
  })

  it('tracks the hovered droppable and resets on cancel', async () => {
    store = createDragKitStore()
    const dragNode = el('drag', 0, 0)
    const dropNode = el('drop', 200, 0)
    draggable(dragNode, { id: 'item-1', data: { type: 'card' } })
    droppable(dropNode, { id: 'zone-1', accept: 'card' })
    await settle()
    pointer('pointerdown', dragNode, 10, 10)
    pointer('pointermove', document, 220, 10)
    expect(get(store).overDroppableId).toBe('zone-1')
    key(document.body, 'Escape')
    expect(get(store)).toMatchObject({ isDragging: false, overDroppableId: null })
  })

  it('reorders a sortable store when an item is dropped on another item', async () => {
    store = createDragKitStore()
    const list = createSortableStore({ items: ['a', 'b', 'c'] })
    const nodes = ['a', 'b', 'c'].map((id, index) => el(id, 0, index * 48))
    nodes.forEach((node, index) => sortableItem(node, { id: ['a', 'b', 'c'][index]! }))
    await settle()
    pointer('pointerdown', nodes[0]!, 50, 20)
    pointer('pointermove', document, 50, 116)
    pointer('pointerup', document, 50, 116)
    expect(get(list).items).toEqual(['b', 'c', 'a'])
    list.destroy()
  })

  it('unregisters actions on destroy', async () => {
    store = createDragKitStore()
    const node = el('drag', 0, 0)
    const action = draggable(node, { id: 'item-1' })
    await settle()
    action.destroy?.()
    expect(store.getKernel()!.getDraggable('item-1')).toBeUndefined()
  })

  it('does not register an action destroyed before the kernel was ready', async () => {
    store = createDragKitStore()
    const node = el('drag', 0, 0)
    const action = draggable(node, { id: 'item-1' })
    action.destroy?.()
    await settle()
    expect(store.getKernel()!.getDraggable('item-1')).toBeUndefined()
  })
})

// F9: a plugin whose uninstall fails left an unhandled rejection behind store.destroy()
describe('Svelte store destroy with a failing plugin uninstall', () => {
  it('reports the error with console.error instead of an unhandled rejection', async () => {
    const rejections: unknown[] = []
    const onRejection = (reason: unknown) => rejections.push(reason)
    process.on('unhandledRejection', onRejection)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const error = new Error('uninstall failed')
      const failing = createDragKitStore({
        plugins: [
          {
            name: 'failing-uninstall',
            type: 'optional',
            version: '1.0.0',
            install() {},
            uninstall() {
              throw error
            },
          },
        ],
      })
      await failing.ready
      failing.destroy()
      await settle()

      expect(errorSpy).toHaveBeenCalledWith('[dragkit] destroy failed:', error)
      expect(rejections).toEqual([])
    } finally {
      errorSpy.mockRestore()
      process.off('unhandledRejection', onRejection)
    }
  })
})
