/**
 * Svelte adapter tests: actions and stores with a real kernel and svelte/store.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { get } from 'svelte/store'
import {
  createDragKitStore,
  createSortableStore,
  draggable,
  droppable,
  getDragKitStore,
  sortableItem,
  type DragKitStore,
} from '../../src/adapters/svelte'
import { whenKernel } from '../../src/adapters/svelte/store'
import { key, layout, pointer } from '../helpers/dom'

let store: DragKitStore | null = null

afterEach(() => {
  store?.destroy()
  store = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function el(id: string, left: number, top: number): HTMLElement {
  const node = document.createElement('div')
  node.id = id
  document.body.appendChild(node)
  return layout(node, { left, top, width: 100, height: 40 })
}

describe('createDragKitStore', () => {
  it('resolves ready with the kernel and becomes the global store', async () => {
    store = createDragKitStore()
    expect(getDragKitStore()).toBe(store)
    expect(store.getKernel()).toBeNull()
    const kernel = await store.ready
    expect(store.getKernel()).toBe(kernel)
    expect(get(store)).toEqual({
      isDragging: false,
      activeId: null,
      activeDraggable: null,
      activeDroppable: null,
      overDroppableId: null,
    })
  })

  it('tracks the active item through a drop', async () => {
    store = createDragKitStore()
    const dragNode = el('drag', 0, 0)
    const dropNode = el('drop', 200, 0)
    draggable(dragNode, { id: 'item', data: { type: 'card' } })
    droppable(dropNode, { id: 'zone', accept: ['card'] })
    await store.ready
    pointer('pointerdown', dragNode, 10, 10)
    expect(get(store)).toMatchObject({ isDragging: true, activeId: 'item' })
    pointer('pointermove', document, 220, 10)
    expect(get(store).activeDroppable?.id).toBe('zone')
    pointer('pointerup', document, 220, 10)
    expect(get(store)).toMatchObject({ isDragging: false, activeId: null, overDroppableId: null })
  })

  it('rejects ready and releases the kernel when destroyed early', async () => {
    const early = createDragKitStore()
    early.destroy()
    await expect(early.ready).rejects.toThrow(/destroyed/)
    expect(getDragKitStore()).toBeNull()
  })

  it('whenKernel warns without a store', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const register = vi.fn()
    whenKernel(null, register)()
    expect(register).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalled()
  })
})

describe('draggable / droppable actions', () => {
  it('updates disabled, data and accept, and re-registers on id change', async () => {
    store = createDragKitStore()
    const kernel = await store.ready
    const dragNode = el('drag', 0, 0)
    const dropNode = el('drop', 200, 0)
    const drag = draggable(dragNode, { id: 'a', data: { type: 'card' } })
    const drop = droppable(dropNode, { id: 'z', accept: 'card' })

    drag.update!({ id: 'a', disabled: true, data: { type: 'photo' } })
    drop.update!({ id: 'z', disabled: true, accept: 'photo' })
    expect(kernel.getDraggable('a')!.isDisabled()).toBe(true)
    expect(kernel.getDraggable('a')!.data.type).toBe('photo')
    expect(kernel.getDroppable('z')!.isDisabled()).toBe(true)
    expect(kernel.getDroppable('z')!.options.accept).toBe('photo')
    drag.update!({ id: 'a', disabled: false, data: { type: 'photo' } })
    drop.update!({ id: 'z', disabled: false, accept: 'photo' })
    expect(kernel.getDraggable('a')!.isDisabled()).toBe(false)
    expect(kernel.getDroppable('z')!.isDisabled()).toBe(false)

    drag.update!({ id: 'b' })
    drop.update!({ id: 'y' })
    expect(kernel.getDraggable('a')).toBeUndefined()
    expect(kernel.getDraggable('b')).toBeDefined()
    expect(kernel.getDroppable('z')).toBeUndefined()
    expect(kernel.getDroppable('y')).toBeDefined()

    drag.destroy!()
    drop.destroy!()
    expect(kernel.getDraggable('b')).toBeUndefined()
    expect(kernel.getDroppable('y')).toBeUndefined()
  })

  it('resolves the handle selector', async () => {
    store = createDragKitStore()
    const kernel = await store.ready
    const node = el('drag', 0, 0)
    const grip = document.createElement('span')
    grip.className = 'grip'
    node.appendChild(grip)
    draggable(node, { id: 'a', handle: '.grip' })
    expect(kernel.getDraggable('a')!.options.handle).toBe(grip)
  })

  it('warns about duplicate ids instead of throwing', async () => {
    store = createDragKitStore()
    await store.ready
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    draggable(el('a', 0, 0), { id: 'same' })
    draggable(el('b', 0, 0), { id: 'same' })
    droppable(el('c', 0, 0), { id: 'zone' })
    droppable(el('d', 0, 0), { id: 'zone' })
    sortableItem(el('e', 0, 0), { id: 'same' })
    expect(warn).toHaveBeenCalledTimes(3)
  })
})

describe('sortable store', () => {
  async function setup(ids = ['a', 'b', 'c']) {
    store = createDragKitStore()
    const list = createSortableStore({ items: ids })
    const nodes = ids.map((id, index) => el(id, 0, index * 48))
    const actions = nodes.map((node, index) => sortableItem(node, { id: ids[index]! }))
    await store.ready
    return { list, nodes, actions, kernel: store.getKernel()! }
  }

  it('reports the active item and hovered index, then reorders on drop', async () => {
    const { list, nodes } = await setup()
    pointer('pointerdown', nodes[0]!, 50, 20)
    expect(get(list)).toMatchObject({ activeId: 'a', isDragging: true })
    pointer('pointermove', document, 50, 68)
    expect(get(list).overIndex).toBe(1)
    pointer('pointermove', document, 50, 116)
    expect(get(list).overIndex).toBe(2)
    pointer('pointerup', document, 50, 116)
    expect(get(list)).toEqual({
      items: ['b', 'c', 'a'],
      activeId: null,
      overIndex: null,
      isDragging: false,
    })
    list.destroy()
  })

  it('keeps the order on cancel, on a drop outside the list and for foreign items', async () => {
    const { list, nodes, kernel } = await setup()
    pointer('pointerdown', nodes[0]!, 50, 20)
    pointer('pointermove', document, 50, 116)
    key(document.body, 'Escape')
    expect(get(list)).toMatchObject({ items: ['a', 'b', 'c'], isDragging: false, overIndex: null })

    pointer('pointerdown', nodes[0]!, 50, 20)
    pointer('pointermove', document, 500, 500)
    pointer('pointerup', document, 500, 500)
    expect(get(list).items).toEqual(['a', 'b', 'c'])

    const outsider = el('x', 0, 300)
    kernel.draggable(outsider, { id: 'x' })
    pointer('pointerdown', outsider, 50, 320)
    expect(get(list).activeId).toBeNull()
    pointer('pointermove', document, 50, 20)
    expect(get(list).overIndex).toBeNull()
    pointer('pointerup', document, 50, 20)
    expect(get(list).items).toEqual(['a', 'b', 'c'])
    list.destroy()
  })

  it('offers manual item operations', async () => {
    const { list } = await setup()
    list.moveItem(0, 2)
    expect(get(list).items).toEqual(['b', 'c', 'a'])
    list.addItem('d')
    list.addItem('z', 0)
    expect(get(list).items).toEqual(['z', 'b', 'c', 'a', 'd'])
    list.removeItem('c')
    list.setItems(['q'])
    expect(get(list).items).toEqual(['q'])
    list.destroy()
  })

  it('sortableItem toggles disabled, re-registers on id change and cleans up', async () => {
    const { actions, kernel, nodes } = await setup(['a'])
    actions[0]!.update!({ id: 'a', disabled: true })
    expect(kernel.getDraggable('a')!.isDisabled()).toBe(true)
    expect(kernel.getDroppable('a')!.isDisabled()).toBe(true)
    actions[0]!.update!({ id: 'a', disabled: false })
    expect(kernel.getDraggable('a')!.isDisabled()).toBe(false)
    actions[0]!.update!({ id: 'b' })
    expect(kernel.getDraggable('a')).toBeUndefined()
    expect(nodes[0]!.getAttribute('data-sortable-id')).toBe('b')
    actions[0]!.destroy!()
    expect(kernel.getDroppable('b')).toBeUndefined()
    expect(nodes[0]!.hasAttribute('data-sortable-id')).toBe(false)
  })
})
