/**
 * Regression tests for the vanilla kernel: pointer gestures, listener cleanup,
 * documented options and plugin cleanup. They run against a real kernel.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDragKit, type DragKitKernel } from '../../src'
import { constraints, keyboardSensor, multiDrag, nestedSortable, snapGrid } from '../../src/plugins'
import type { Sensor } from '../../src/types'
import { key, layout, pointer, trackListeners } from '../helpers/dom'

let kernel: DragKitKernel | null = null

function card(id = 'card', box = { left: 0, top: 0, width: 100, height: 40 }): HTMLElement {
  const element = document.createElement('div')
  element.textContent = id
  document.body.appendChild(element)
  return layout(element, box)
}

afterEach(async () => {
  await kernel?.destroy()
  kernel = null
  document.body.innerHTML = ''
  vi.useRealTimers()
})

describe('pointer gesture cleanup', () => {
  let docTracker: ReturnType<typeof trackListeners>
  let winTracker: ReturnType<typeof trackListeners>

  beforeEach(async () => {
    kernel = await createDragKit()
    docTracker = trackListeners(document)
    winTracker = trackListeners(window)
  })

  afterEach(() => {
    docTracker.restore()
    winTracker.restore()
  })

  const endings: Array<[string, (element: HTMLElement) => void]> = [
    ['drop', (element) => pointer('pointerup', element, 60, 10)],
    ['pointercancel', (element) => pointer('pointercancel', element, 60, 10)],
    ['window blur', () => window.dispatchEvent(new Event('blur'))],
    ['Escape', () => key(document.body, 'Escape')],
    [
      'kernel destroy',
      () => {
        void kernel!.destroy()
      },
    ],
  ]

  for (const [name, end] of endings) {
    it(`removes every document/window listener after ${name}`, async () => {
      const element = card()
      kernel!.draggable(element, { id: 'card' })
      pointer('pointerdown', element, 10, 10)
      pointer('pointermove', document, 60, 10)
      expect(docTracker.active().length + winTracker.active().length).toBeGreaterThan(0)
      end(element)
      // The click guard after a real drag lives until the end of the current task.
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(docTracker.active()).toEqual([])
      expect(winTracker.active()).toEqual([])
      expect(kernel!.isDragging()).toBe(false)
      expect(element.style.transform).toBe('')
    })
  }

  it('does not accumulate listeners across many drags', async () => {
    const element = card()
    kernel!.draggable(element, { id: 'card' })
    for (let i = 0; i < 200; i++) {
      pointer('pointerdown', element, 10, 10)
      pointer('pointermove', document, 20 + i, 10)
      if (i % 2) pointer('pointerup', document, 20 + i, 10)
      else key(document.body, 'Escape')
    }
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(docTracker.active()).toEqual([])
    expect(winTracker.active()).toEqual([])
  })
})

describe('pointer gesture behaviour', () => {
  it('cancels a pointer drag with Escape', async () => {
    kernel = await createDragKit()
    const element = card()
    const onDragCancel = vi.fn()
    const onDragEnd = vi.fn()
    kernel.draggable(element, { id: 'card', onDragCancel, onDragEnd })
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 60, 10)
    key(document.body, 'Escape')
    expect(onDragCancel).toHaveBeenCalledWith(expect.objectContaining({ reason: 'escape' }))
    pointer('pointerup', document, 60, 10)
    expect(onDragEnd).not.toHaveBeenCalled()
  })

  it('honours the distance activation threshold so a click is not a drag', async () => {
    kernel = await createDragKit()
    const element = card()
    const onDragStart = vi.fn()
    kernel.draggable(element, { id: 'card', distance: 5, onDragStart })
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 12, 11)
    pointer('pointerup', document, 12, 11)
    expect(onDragStart).not.toHaveBeenCalled()

    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 30, 10)
    expect(onDragStart).toHaveBeenCalledTimes(1)
    pointer('pointerup', document, 30, 10)
  })

  it('honours the delay activation constraint', async () => {
    vi.useFakeTimers()
    kernel = await createDragKit()
    const element = card()
    const onDragStart = vi.fn()
    kernel.draggable(element, { id: 'card', delay: 200, onDragStart })
    pointer('pointerdown', element, 10, 10)
    pointer('pointerup', document, 10, 10)
    vi.advanceTimersByTime(300)
    expect(onDragStart).not.toHaveBeenCalled()

    pointer('pointerdown', element, 10, 10)
    vi.advanceTimersByTime(250)
    expect(onDragStart).toHaveBeenCalledTimes(1)
    pointer('pointerup', document, 10, 10)
  })

  it('ignores pointer types that are not enabled in `sensors`', async () => {
    kernel = await createDragKit({ sensors: ['touch'] })
    const element = card()
    const onDragStart = vi.fn()
    kernel.draggable(element, { id: 'card', onDragStart })
    pointer('pointerdown', element, 10, 10, { pointerType: 'mouse' })
    expect(onDragStart).not.toHaveBeenCalled()
    pointer('pointerdown', element, 10, 10, { pointerType: 'touch' })
    expect(onDragStart).toHaveBeenCalledTimes(1)
    pointer('pointerup', document, 10, 10, { pointerType: 'touch' })
  })

  it('registers the keyboard sensor and auto-scroll from kernel options', async () => {
    kernel = await createDragKit({ sensors: ['pointer', 'keyboard'], autoScroll: true })
    const names = kernel.listPlugins().map((plugin) => plugin.name)
    expect(names).toContain('keyboard-sensor')
    expect(names).toContain('auto-scroll')
  })

  it('clamps movement to the `bounds` option', async () => {
    kernel = await createDragKit()
    const parent = layout(document.createElement('div'), {
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    })
    document.body.appendChild(parent)
    const element = layout(document.createElement('div'), {
      left: 0,
      top: 0,
      width: 50,
      height: 50,
    })
    parent.appendChild(element)
    kernel.draggable(element, { id: 'card', bounds: 'parent' })
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 500, 500)
    expect(kernel.getDraggable('card')!.getTransform()).toEqual({ x: 150, y: 50 })
    pointer('pointerup', document, 500, 500)
  })

  it('applies dragClass and activeClass only while dragging', async () => {
    kernel = await createDragKit()
    const element = card()
    const zone = card('zone', { left: 200, top: 0, width: 100, height: 100 })
    const other = card('other', { left: 400, top: 0, width: 100, height: 100 })
    kernel.draggable(element, { id: 'card', data: { type: 'card' }, dragClass: 'dragging' })
    kernel.droppable(zone, { id: 'zone', accept: 'card', activeClass: 'can-drop' })
    kernel.droppable(other, { id: 'other', accept: 'image', activeClass: 'can-drop' })
    expect(element.classList.contains('dragging')).toBe(false)

    pointer('pointerdown', element, 10, 10)
    expect(element.classList.contains('dragging')).toBe(true)
    expect(zone.classList.contains('can-drop')).toBe(true)
    expect(other.classList.contains('can-drop')).toBe(false)

    key(document.body, 'Escape')
    expect(element.classList.contains('dragging')).toBe(false)
    expect(zone.classList.contains('can-drop')).toBe(false)
  })

  it('sets a grabbing cursor while dragging when cursorGrabbing is set', async () => {
    kernel = await createDragKit()
    const element = card()
    kernel.draggable(element, { id: 'card', cursorGrabbing: true })
    pointer('pointerdown', element, 10, 10)
    expect(document.body.style.cursor).toBe('grabbing')
    pointer('pointerup', document, 10, 10)
    expect(document.body.style.cursor).toBe('')
  })

  it('disables browser panning on draggables so touch drags are not cancelled', async () => {
    kernel = await createDragKit()
    const element = card()
    const instance = kernel.draggable(element, { id: 'card' })
    expect(element.style.touchAction).toBe('none')
    instance.destroy()
    expect(element.style.touchAction).toBe('')
  })

  it('does not start a second drag while another drag is active', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor()] })
    const a = card('a')
    const b = card('b', { left: 0, top: 100, width: 100, height: 40 })
    a.tabIndex = 0
    kernel.draggable(a, { id: 'a' })
    const onDragStartB = vi.fn()
    kernel.draggable(b, { id: 'b', onDragStart: onDragStartB })
    key(a, 'Space')
    expect(kernel.getActiveDraggable()?.id).toBe('a')
    pointer('pointerdown', b, 10, 110)
    expect(onDragStartB).not.toHaveBeenCalled()
    expect(kernel.getActiveDraggable()?.id).toBe('a')
  })

  // F11: a throwing onDragEnd escaped from the pointerup listener and skipped
  // the drop zone's onDrop
  it('still calls onDrop when onDragEnd throws, and reports the error', async () => {
    kernel = await createDragKit()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const element = card()
    const zone = card('zone', { left: 300, top: 0, width: 100, height: 100 })
    const error = new Error('onDragEnd failed')
    const onDrop = vi.fn()
    kernel.draggable(element, {
      id: 'card',
      onDragEnd: () => {
        throw error
      },
    })
    kernel.droppable(zone, { id: 'zone', onDrop })
    pointer('pointerdown', element, 50, 20)
    pointer('pointermove', document, 200, 20)
    pointer('pointermove', document, 350, 50)
    expect(() => pointer('pointerup', document, 350, 50)).not.toThrow()
    expect(onDrop).toHaveBeenCalledTimes(1)
    expect(kernel.isDragging()).toBe(false)
    expect(errorSpy).toHaveBeenCalledWith('[dragkit] Error in onDragEnd:', error)
    errorSpy.mockRestore()
  })

  it('cancels the drag when the dragged draggable is destroyed mid-drag', async () => {
    kernel = await createDragKit()
    const tracker = trackListeners(document)
    try {
      const element = card('a')
      const zone = card('zone', { left: 200, top: 0, width: 100, height: 100 })
      const log: string[] = []
      const draggable = kernel.draggable(element, {
        id: 'a',
        cursorGrabbing: true,
        onDragCancel: (event) => log.push(`cancel:${event.reason}`),
        onDragEnd: () => log.push('end'),
      })
      kernel.droppable(zone, {
        id: 'zone',
        activeClass: 'can-drop',
        onDrop: () => log.push('drop'),
      })
      pointer('pointerdown', element, 10, 10)
      pointer('pointermove', document, 250, 50)
      draggable.destroy()
      expect(log).toEqual(['cancel:programmatic'])
      expect(document.body.style.cursor).toBe('')
      expect(zone.classList.contains('can-drop')).toBe(false)
      expect(tracker.active()).toEqual([])
      pointer('pointerup', document, 250, 50)
      expect(log).toEqual(['cancel:programmatic'])
    } finally {
      tracker.restore()
    }
  })

  it('frees the keyboard sensor when the dragged draggable is destroyed', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor()] })
    const a = card('a')
    const b = card('b', { left: 0, top: 100, width: 100, height: 40 })
    a.tabIndex = 0
    b.tabIndex = 0
    const events: string[] = []
    for (const type of ['drag:start', 'drag:end', 'drag:cancel'] as const) {
      kernel.on(type, (event) => events.push(`${type}:${event.draggable.id}`))
    }
    const draggable = kernel.draggable(a, { id: 'a' })
    kernel.draggable(b, { id: 'b' })
    a.focus()
    key(a, 'Space')
    draggable.destroy()
    key(a, 'Space')
    b.focus()
    key(b, 'Space')
    key(b, 'Space')
    expect(events).toEqual(['drag:start:a', 'drag:cancel:a', 'drag:start:b', 'drag:end:b'])
  })
})

describe('scrolling during a drag', () => {
  it('keeps the element under a still pointer and re-evaluates the drop target', async () => {
    kernel = await createDragKit()
    let scrollY = 0
    const scrolled = (element: HTMLElement) => {
      const painted = element.getBoundingClientRect
      element.getBoundingClientRect = () => {
        const rect = painted()
        return new DOMRect(rect.left, rect.top - scrollY, rect.width, rect.height)
      }
      return element
    }
    const element = scrolled(card('a'))
    const zone = scrolled(card('zone', { left: 0, top: 300, width: 200, height: 100 }))
    kernel.draggable(element, { id: 'a' })
    const onDragEnter = vi.fn()
    kernel.droppable(zone, { id: 'zone', onDragEnter })
    const moves: Array<{ delta: { x: number; y: number }; scroll?: { x: number; y: number } }> = []
    kernel.on('drag:move', (event) => moves.push({ delta: event.delta, scroll: event.scroll }))
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 10, 60)
    scrollY = 250
    document.dispatchEvent(new Event('scroll'))
    expect(moves.at(-1)).toEqual({ delta: { x: 0, y: 300 }, scroll: { x: 0, y: 250 } })
    expect(element.getBoundingClientRect().top).toBe(50)
    expect(onDragEnter).toHaveBeenCalledTimes(1)
    pointer('pointerup', document, 10, 60)
  })

  it('clamps to bounds measured after the scroll, not at drag start', async () => {
    kernel = await createDragKit()
    let scrollTop = 0
    const parent = document.createElement('div')
    Object.defineProperty(parent, 'scrollTop', { get: () => scrollTop })
    layout(parent, { left: 0, top: 0, width: 200, height: 300 })
    const element = layout(document.createElement('div'), {
      left: 0,
      top: 0,
      width: 50,
      height: 50,
    })
    const painted = element.getBoundingClientRect
    element.getBoundingClientRect = () => {
      const rect = painted()
      return new DOMRect(rect.left, rect.top - scrollTop, rect.width, rect.height)
    }
    parent.appendChild(element)
    document.body.appendChild(parent)
    kernel.draggable(element, { id: 'a', bounds: 'parent' })
    pointer('pointerdown', element, 25, 25)
    pointer('pointermove', document, 25, 125)
    scrollTop = 200
    parent.dispatchEvent(new Event('scroll'))
    // Still under the pointer (y=125), which is inside the parent box.
    expect(element.getBoundingClientRect().top).toBe(100)
    pointer('pointermove', document, 25, 500)
    expect(element.getBoundingClientRect().top).toBe(250)
    pointer('pointerup', document, 25, 500)
  })
})

describe('auto-scroll during a drag', () => {
  /** A list that scrolls, with `scrollHeight` under the test's control. */
  function scroller(height: { value: number }) {
    const list = layout(document.createElement('div'), {
      left: 0,
      top: 0,
      width: 200,
      height: 200,
    })
    Object.defineProperty(list, 'scrollHeight', { get: () => height.value })
    Object.defineProperty(list, 'clientHeight', { value: 200 })
    document.body.appendChild(list)
    return list
  }

  function frames() {
    const callbacks: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callbacks.push(callback)
      return callbacks.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    return {
      run(count: number) {
        for (let i = 0; i < count; i++) callbacks.shift()?.(0)
      },
      pending: () => callbacks.length,
    }
  }

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('stops at the scroll extent measured at drag start, though the dragged element grows it', async () => {
    const height = { value: 500 }
    const list = scroller(height)
    const raf = frames()
    kernel = await createDragKit({
      autoScroll: { scrollableElements: [list], scrollWindow: false, speed: 40 },
    })
    const element = card('a')
    kernel.draggable(element, { id: 'a' })
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 100, 190)
    // In a browser the translated element follows the scroll and extends the content.
    height.value = 50000
    raf.run(100)
    expect(list.scrollTop).toBe(300)
    // Nothing left to scroll: the frame loop ends.
    expect(raf.pending()).toBe(0)
    pointer('pointerup', document, 100, 190)
  })

  it('moves the element along in the frame it scrolls, not after the next scroll event', async () => {
    const list = scroller({ value: 500 })
    const raf = frames()
    kernel = await createDragKit({
      autoScroll: { scrollableElements: [list], scrollWindow: false, speed: 40 },
    })
    const element = card('a')
    const painted = element.getBoundingClientRect
    element.getBoundingClientRect = () => {
      const rect = painted()
      return new DOMRect(rect.left, rect.top - list.scrollTop, rect.width, rect.height)
    }
    list.appendChild(element)
    kernel.draggable(element, { id: 'a' })
    const moves: number[] = []
    kernel.on('drag:move', (event) => moves.push(event.delta.y))
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 100, 190)
    raf.run(1)
    const scrolled = list.scrollTop
    expect(scrolled).toBeGreaterThan(0)
    // No scroll event was dispatched, yet the element already follows the scroll.
    expect(moves.at(-1)).toBe(180 + scrolled)
    expect(element.getBoundingClientRect().top).toBe(180)
    // One frame loop only, however many drag:move events the scroll caused.
    expect(raf.pending()).toBe(1)
    pointer('pointerup', document, 100, 190)
  })
})

describe('kernel API', () => {
  it('keeps an inline transform of the app when a draggable or the kernel is destroyed', async () => {
    kernel = await createDragKit()
    const a = card('a')
    const b = card('b')
    a.style.transform = 'rotate(5deg)'
    b.style.transform = 'scale(2)'
    kernel.draggable(a, { id: 'a' }).destroy()
    expect(a.style.transform).toBe('rotate(5deg)')
    kernel.draggable(b, { id: 'b' })
    pointer('pointerdown', b, 10, 10)
    pointer('pointermove', document, 60, 10)
    await kernel.destroy()
    expect(b.style.transform).toBe('scale(2)')
  })

  it('detectCollision without a position skips the draggable itself and non-accepting zones', async () => {
    kernel = await createDragKit()
    const element = card('item', { left: 0, top: 0, width: 100, height: 40 })
    const draggable = kernel.draggable(element, { id: 'item', data: { type: 'card' } })
    kernel.droppable(element, { id: 'item' })
    const zone = card('zone', { left: 0, top: 0, width: 100, height: 40 })
    kernel.droppable(zone, { id: 'zone', accept: 'image' })
    expect(kernel.detectCollision(draggable)).toBeNull()
  })

  it('cleans element attributes when the kernel is destroyed', async () => {
    kernel = await createDragKit()
    const element = card()
    const zone = card('zone')
    kernel.draggable(element, { id: 'card' })
    kernel.droppable(zone, { id: 'zone' })
    await kernel.destroy()
    expect(element.hasAttribute('data-draggable-id')).toBe(false)
    expect(element.hasAttribute('draggable')).toBe(false)
    expect(zone.hasAttribute('data-droppable-id')).toBe(false)
  })

  it('destroy uninstalls plugins newest first, so optional plugins clean up with the core still there', async () => {
    const plugin = multiDrag({ selectionClass: 'picked' })
    kernel = await createDragKit({ plugins: [plugin] })
    const element = card('a')
    kernel.draggable(element, { id: 'a' })
    plugin.api!.select('a')
    await kernel.destroy()
    kernel = null
    expect(element.classList.contains('picked')).toBe(false)
  })

  it('removeSensor detaches sensors added with addSensor', async () => {
    kernel = await createDragKit()
    const log = vi.spyOn(console, 'log').mockImplementation(() => {})
    const sensor: Sensor = {
      type: 'keyboard',
      attach: vi.fn(),
      detach: vi.fn(),
      isActive: () => false,
      activate: vi.fn(),
      deactivate: vi.fn(),
    }
    kernel.addSensor(sensor)
    expect(kernel.getSensors()).toContain(sensor)
    kernel.removeSensor('keyboard')
    expect(sensor.detach).toHaveBeenCalled()
    expect(kernel.getSensors()).not.toContain(sensor)
    expect(log).not.toHaveBeenCalled()
    log.mockRestore()
  })
})

describe('constraints plugin', () => {
  it('clamps to bounds using the untransformed layout, as browsers report transformed rects', async () => {
    const plugin = constraints()
    kernel = await createDragKit({ plugins: [plugin] })
    const parent = layout(document.createElement('div'), {
      left: 0,
      top: 0,
      width: 200,
      height: 100,
    })
    document.body.appendChild(parent)
    const element = layout(document.createElement('div'), {
      left: 0,
      top: 0,
      width: 50,
      height: 50,
    })
    parent.appendChild(element)
    kernel.draggable(element, { id: 'card' })
    plugin.api!.setBounds('card', 'parent')
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 110, 10)
    pointer('pointermove', document, 140, 10)
    pointer('pointermove', document, 500, 10)
    expect(kernel.getDraggable('card')!.getTransform()).toEqual({ x: 150, y: 0 })
    pointer('pointerup', document, 500, 10)
  })
})

describe('optional plugin cleanup', () => {
  it('snapGrid hides its overlay when a drag is cancelled', async () => {
    kernel = await createDragKit({ plugins: [snapGrid({ size: 10, showGrid: true })] })
    const element = card()
    kernel.draggable(element, { id: 'card' })
    const before = document.body.children.length
    pointer('pointerdown', element, 10, 10)
    expect(document.body.children.length).toBe(before + 1)
    key(document.body, 'Escape')
    expect(document.body.children.length).toBe(before)
  })

  it('multiDrag resets the other selected items when a drag is cancelled', async () => {
    const plugin = multiDrag()
    kernel = await createDragKit({ plugins: [plugin] })
    const a = card('a')
    const b = card('b', { left: 0, top: 100, width: 100, height: 40 })
    kernel.draggable(a, { id: 'a' })
    kernel.draggable(b, { id: 'b' })
    plugin.api!.select('a')
    plugin.api!.select('b')
    pointer('pointerdown', a, 10, 10)
    pointer('pointermove', document, 60, 10)
    expect(b.style.transform).not.toBe('')
    key(document.body, 'Escape')
    expect(b.style.transform).toBe('')
  })

  it('nestedSortable lets a destroyed tree be created again with the same id', async () => {
    const plugin = nestedSortable()
    kernel = await createDragKit({ plugins: [plugin] })
    const container = document.createElement('div')
    document.body.appendChild(container)
    const tree = plugin.api!.create(container, { id: 'tree', items: [{ id: 'a"b', children: [] }] })
    tree.destroy()
    expect(() =>
      plugin.api!.create(container, { id: 'tree', items: [{ id: 'a"b', children: [] }] })
    ).not.toThrow()
  })
})
