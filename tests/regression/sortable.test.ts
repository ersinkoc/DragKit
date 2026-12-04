/**
 * Vanilla sortable lists and grids (README "Sortable List" / "Sortable Grid").
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDragKit, type DragKitKernel } from '../../src'
import { keyboardSensor } from '../../src/plugins'
import { key, layout, pointer, trackListeners } from '../helpers/dom'

let kernel: DragKitKernel | null = null

afterEach(async () => {
  await kernel?.destroy()
  kernel = null
  document.body.innerHTML = ''
})

/** A vertical list of 40px rows (with an 8px gap) starting at `top`. */
function list(ids: string[], left = 0, top = 0, horizontal = false): HTMLElement {
  const container = document.createElement('ul')
  const size = 40
  const gap = 8
  layout(
    container,
    horizontal
      ? { left, top, width: Math.max(1, ids.length) * (size + gap), height: size }
      : { left, top, width: 200, height: Math.max(1, ids.length) * (size + gap) }
  )
  ids.forEach((id, index) => {
    const item = document.createElement('li')
    item.dataset.itemId = id
    item.textContent = id
    container.appendChild(
      layout(
        item,
        horizontal
          ? { left: left + index * (size + gap), top, width: size, height: size }
          : { left, top: top + index * (size + gap), width: 200, height: size }
      )
    )
  })
  document.body.appendChild(container)
  return container
}

function order(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll<HTMLElement>(':scope > [data-item-id]')).map(
    (el) => el.dataset.itemId!
  )
}

function item(container: HTMLElement, id: string): HTMLElement {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-item-id]')).find(
    (el) => el.dataset.itemId === id
  )!
}

/** Drag from the centre of an item to a point and release. */
function drag(element: HTMLElement, x: number, y: number): void {
  const rect = element.getBoundingClientRect()
  const start = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  pointer('pointerdown', element, start.x, start.y)
  pointer('pointermove', document, (start.x + x) / 2, (start.y + y) / 2)
  pointer('pointermove', document, x, y)
  pointer('pointerup', document, x, y)
}

describe('sortable list', () => {
  it('runs the README example: dragging reorders items and reports the new order', async () => {
    kernel = await createDragKit()
    const container = list(['task-1', 'task-2', 'task-3'])
    const onSortEnd = vi.fn()
    const sortable = kernel.sortable(container, {
      id: 'todo-list',
      items: ['task-1', 'task-2', 'task-3'],
      direction: 'vertical',
      animation: { duration: 200, easing: 'ease-out' },
      onSortEnd,
    })
    drag(item(container, 'task-1'), 100, 140)
    expect(onSortEnd).toHaveBeenCalledWith(
      expect.objectContaining({
        item: 'task-1',
        oldIndex: 0,
        newIndex: 2,
        items: ['task-2', 'task-3', 'task-1'],
      })
    )
    expect(sortable.getItems()).toEqual(['task-2', 'task-3', 'task-1'])
    expect(order(container)).toEqual(['task-2', 'task-3', 'task-1'])
  })

  it('moves the last item to the front', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c', 'd'])
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c', 'd'] })
    drag(item(container, 'd'), 100, 2)
    expect(sortable.getItems()).toEqual(['d', 'a', 'b', 'c'])
    expect(order(container)).toEqual(['d', 'a', 'b', 'c'])
  })

  it('keeps the order when an item is dropped on its own slot', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'])
    const onSortEnd = vi.fn()
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'], onSortEnd })
    drag(item(container, 'b'), 100, 70)
    expect(sortable.getItems()).toEqual(['a', 'b', 'c'])
    expect(order(container)).toEqual(['a', 'b', 'c'])
    expect(onSortEnd).toHaveBeenCalledWith(expect.objectContaining({ oldIndex: 1, newIndex: 1 }))
  })

  it('shifts the displaced items by the dragged item size plus the gap while dragging', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'])
    kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'] })
    const a = item(container, 'a')
    pointer('pointerdown', a, 100, 20)
    pointer('pointermove', document, 100, 80)
    expect(item(container, 'b').style.transform).toBe('translate3d(0px, -48px, 0)')
    expect(item(container, 'c').style.transform).toBe('')
    pointer('pointermove', document, 100, 130)
    expect(item(container, 'c').style.transform).toBe('translate3d(0px, -48px, 0)')
    key(document.body, 'Escape')
    expect(item(container, 'b').style.transform).toBe('')
    expect(item(container, 'c').style.transform).toBe('')
    expect(order(container)).toEqual(['a', 'b', 'c'])
  })

  it('supports horizontal lists', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'], 0, 0, true)
    const sortable = kernel.sortable(container, {
      id: 'h',
      items: ['a', 'b', 'c'],
      direction: 'horizontal',
    })
    drag(item(container, 'a'), 120, 20)
    expect(sortable.getItems()).toEqual(['b', 'c', 'a'])
  })

  it('emits sort events through the kernel', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b'])
    kernel.sortable(container, { id: 'l', items: ['a', 'b'] })
    const types: string[] = []
    for (const type of ['sort:start', 'sort:move', 'sort:end'] as const)
      kernel.on(type, (event) => types.push(event.type))
    drag(item(container, 'a'), 100, 90)
    expect(types[0]).toBe('sort:start')
    expect(types).toContain('sort:move')
    expect(types[types.length - 1]).toBe('sort:end')
  })

  it('lets onMove veto a position', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'])
    const sortable = kernel.sortable(container, {
      id: 'l',
      items: ['a', 'b', 'c'],
      onMove: () => false,
    })
    drag(item(container, 'a'), 100, 140)
    expect(sortable.getItems()).toEqual(['a', 'b', 'c'])
  })

  it('aborts the sort when the dragged item is removed mid-drag', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'])
    const onSortEnd = vi.fn()
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'], onSortEnd })
    const a = item(container, 'a')
    pointer('pointerdown', a, 100, 20)
    pointer('pointermove', document, 100, 130)
    sortable.removeItem('a')
    a.remove()
    pointer('pointerup', document, 100, 130)
    expect(onSortEnd).not.toHaveBeenCalled()
    expect(sortable.getItems()).toEqual(['b', 'c'])
    expect(item(container, 'b').style.transform).toBe('')
  })

  it('handles another item being removed mid-drag', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'])
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'] })
    const a = item(container, 'a')
    pointer('pointerdown', a, 100, 20)
    pointer('pointermove', document, 100, 130)
    sortable.removeItem('b')
    item(container, 'b').remove()
    pointer('pointerup', document, 100, 130)
    expect(sortable.getItems()).toEqual(['c', 'a'])
    expect(order(container)).toEqual(['c', 'a'])
  })

  it('transfers items between lists of the same group', async () => {
    kernel = await createDragKit()
    const left = list(['a', 'b'], 0, 0)
    const right = list(['x', 'y'], 300, 0)
    const onRemove = vi.fn()
    const onAdd = vi.fn()
    const from = kernel.sortable(left, { id: 'left', items: ['a', 'b'], group: 'g', onRemove })
    const to = kernel.sortable(right, { id: 'right', items: ['x', 'y'], group: 'g', onAdd })
    drag(item(left, 'a'), 400, 50)
    expect(from.getItems()).toEqual(['b'])
    expect(to.getItems()).toEqual(['x', 'a', 'y'])
    expect(order(right)).toEqual(['x', 'a', 'y'])
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ item: 'a', index: 0, to }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ item: 'a', index: 1, from }))
  })

  // F11: a throwing callback skipped the other lists' callbacks of the same sort
  it('still calls onAdd and onSortEnd when onRemove throws, and reports the error', async () => {
    kernel = await createDragKit()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const left = list(['a', 'b'], 0, 0)
    const right = list(['x', 'y'], 300, 0)
    const error = new Error('onRemove failed')
    const onAdd = vi.fn()
    const onSortEnd = vi.fn()
    kernel.sortable(left, {
      id: 'left',
      items: ['a', 'b'],
      group: 'g',
      onRemove: () => {
        throw error
      },
      onSortEnd,
    })
    const to = kernel.sortable(right, { id: 'right', items: ['x', 'y'], group: 'g', onAdd })
    drag(item(left, 'a'), 400, 50)
    expect(to.getItems()).toEqual(['x', 'a', 'y'])
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onSortEnd).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledWith('[dragkit] Error in onRemove:', error)
    errorSpy.mockRestore()
  })

  it('does not transfer between lists without a shared group', async () => {
    kernel = await createDragKit()
    const left = list(['a', 'b'], 0, 0)
    const right = list(['x', 'y'], 300, 0)
    const from = kernel.sortable(left, { id: 'left', items: ['a', 'b'] })
    const to = kernel.sortable(right, { id: 'right', items: ['x', 'y'] })
    drag(item(left, 'a'), 400, 50)
    expect(from.getItems()).toEqual(['a', 'b'])
    expect(to.getItems()).toEqual(['x', 'y'])
  })

  it('sorts inside a nested list without moving the parent', async () => {
    kernel = await createDragKit()
    const outer = list(['p1', 'p2'], 0, 0)
    const inner = list(['c1', 'c2', 'c3'], 20, 200)
    item(outer, 'p1').appendChild(inner)
    const parent = kernel.sortable(outer, { id: 'outer', items: ['p1', 'p2'] })
    const child = kernel.sortable(inner, { id: 'inner', items: ['c1', 'c2', 'c3'] })
    drag(item(inner, 'c1'), 100, 340)
    expect(child.getItems()).toEqual(['c2', 'c3', 'c1'])
    expect(parent.getItems()).toEqual(['p1', 'p2'])
  })

  it('accepts item ids that are not valid CSS selectors', async () => {
    kernel = await createDragKit()
    const ids = ['a"]', 'b\\', 'c d']
    const container = list(ids)
    const sortable = kernel.sortable(container, { id: 'l', items: ids })
    expect(sortable.getItemElements()).toHaveLength(3)
  })

  it('sorts with the keyboard sensor', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 50 })] })
    const container = list(['a', 'b', 'c'])
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'] })
    const a = item(container, 'a')
    a.tabIndex = 0
    key(a, 'Space')
    key(a, 'ArrowDown')
    key(a, 'Space')
    expect(sortable.getItems()).toEqual(['b', 'a', 'c'])
  })

  it('destroy unregisters items and removes its listeners', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b'])
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b'] })
    expect(kernel.getDraggable('a')).toBeDefined()
    sortable.destroy()
    expect(kernel.getDraggable('a')).toBeUndefined()
    expect(container.hasAttribute('data-sortable-id')).toBe(false)
    expect(() => kernel!.sortable(container, { id: 'l', items: ['a', 'b'] })).not.toThrow()
  })

  it('leaves no document listeners behind after a sort', async () => {
    kernel = await createDragKit()
    const tracker = trackListeners(document)
    try {
      const container = list(['a', 'b'])
      kernel.sortable(container, { id: 'l', items: ['a', 'b'] })
      drag(item(container, 'a'), 100, 90)
      // The click guard after a real drag lives until the end of the current task.
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(tracker.active()).toEqual([])
    } finally {
      tracker.restore()
    }
  })
})

describe('sortable drop position', () => {
  it('uses the release point, not only the last move', async () => {
    kernel = await createDragKit()
    const container = list(['a', 'b', 'c'])
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'] })
    pointer('pointerdown', item(container, 'a'), 100, 20)
    pointer('pointermove', document, 100, 80)
    pointer('pointerup', document, 100, 140)
    expect(sortable.getItems()).toEqual(['b', 'c', 'a'])
  })

  it('follows the list when it scrolls during the drag (auto-scroll)', async () => {
    kernel = await createDragKit()
    const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j']
    // A 100px tall scrolling list of 40px rows with an 8px gap.
    const container = document.createElement('ul')
    let scrollTop = 0
    Object.defineProperty(container, 'scrollTop', { get: () => scrollTop })
    layout(container, { left: 0, top: 0, width: 200, height: 100 })
    ids.forEach((id, index) => {
      const row = document.createElement('li')
      row.dataset.itemId = id
      const box = layout(row, { left: 0, top: index * 48, width: 200, height: 40 })
      const painted = box.getBoundingClientRect
      row.getBoundingClientRect = () => {
        const rect = painted()
        return new DOMRect(rect.left, rect.top - scrollTop, rect.width, rect.height)
      }
      container.appendChild(row)
    })
    document.body.appendChild(container)
    const sortable = kernel.sortable(container, { id: 'l', items: ids })
    pointer('pointerdown', item(container, 'a'), 100, 20)
    pointer('pointermove', document, 100, 55)
    pointer('pointermove', document, 100, 90)
    // The list scrolls 240px under a still pointer: y=90 is now content y=330.
    scrollTop = 240
    pointer('pointerup', document, 100, 90)
    expect(sortable.getItems()).toEqual(['b', 'c', 'd', 'e', 'f', 'g', 'a', 'h', 'i', 'j'])
  })

  it('keeps focus on an item moved with the keyboard', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 50 })] })
    const container = list(['a', 'b', 'c'])
    const sortable = kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'] })
    const a = item(container, 'a')
    a.tabIndex = 0
    a.focus()
    key(a, 'Space')
    key(a, 'ArrowDown')
    key(a, 'Space')
    expect(sortable.getItems()).toEqual(['b', 'a', 'c'])
    expect(document.activeElement).toBe(a)
  })
})

describe('sortable grid', () => {
  function grid(ids: string[], columns: number): HTMLElement {
    const container = document.createElement('div')
    layout(container, { left: 0, top: 0, width: columns * 116, height: 400 })
    ids.forEach((id, index) => {
      const cell = document.createElement('div')
      cell.dataset.itemId = id
      container.appendChild(
        layout(cell, {
          left: (index % columns) * 116,
          top: Math.floor(index / columns) * 116,
          width: 100,
          height: 100,
        })
      )
    })
    document.body.appendChild(container)
    return container
  }

  it('runs the README example: moves an item to the hovered cell', async () => {
    kernel = await createDragKit()
    const container = grid(['img-1', 'img-2', 'img-3', 'img-4'], 3)
    const onSortEnd = vi.fn()
    const instance = kernel.sortableGrid(container, {
      id: 'image-grid',
      items: ['img-1', 'img-2', 'img-3', 'img-4'],
      columns: 3,
      gap: 16,
      onSortEnd,
    })
    drag(item(container, 'img-1'), 50, 166)
    expect(instance.getItems()).toEqual(['img-2', 'img-3', 'img-4', 'img-1'])
    expect(onSortEnd).toHaveBeenCalledWith(expect.objectContaining({ oldIndex: 0, newIndex: 3 }))
    expect(instance.getItemPosition('img-1')).toEqual({ row: 1, column: 0 })
  })

  it('moves displaced cells into the neighbouring slot', async () => {
    kernel = await createDragKit()
    const container = grid(['a', 'b', 'c', 'd'], 3)
    kernel.sortableGrid(container, { id: 'g', items: ['a', 'b', 'c', 'd'], columns: 3 })
    pointer('pointerdown', item(container, 'a'), 50, 50)
    pointer('pointermove', document, 282, 50)
    expect(item(container, 'b').style.transform).toBe('translate3d(-116px, 0px, 0)')
    expect(item(container, 'c').style.transform).toBe('translate3d(-116px, 0px, 0)')
    expect(item(container, 'd').style.transform).toBe('')
    key(document.body, 'Escape')
  })
})

describe('kernel options passed as undefined', () => {
  /** Transition of the neighbour that moves aside while `a` is dragged past it */
  async function neighbourTransition(
    options: Parameters<typeof createDragKit>[0]
  ): Promise<string> {
    kernel = await createDragKit(options)
    const container = list(['a', 'b', 'c'])
    kernel.sortable(container, { id: 'l', items: ['a', 'b', 'c'] })
    const a = item(container, 'a')
    const rect = a.getBoundingClientRect()
    pointer('pointerdown', a, rect.left + 100, rect.top + 20)
    pointer('pointermove', document, 100, 60)
    pointer('pointermove', document, 100, 140)
    const transition = item(container, 'b').style.transition
    pointer('pointerup', document, 100, 140)
    return transition
  }

  it('animation: undefined keeps the default sortable animation', async () => {
    expect(await neighbourTransition({ animation: undefined })).toBe('transform 200ms ease-out')
  })

  it('configure() with undefined values keeps the current options', async () => {
    kernel = await createDragKit({ animation: { duration: 100, easing: 'linear' } })
    kernel.configure({ animation: undefined, collision: undefined })
    expect(kernel.getOptions().animation).toEqual({ duration: 100, easing: 'linear' })
    expect(kernel.getOptions().collision).toBe('rectangle')
  })

  it('animation: false still turns the animation off', async () => {
    expect(await neighbourTransition({ animation: false })).toBe('')
  })
})
