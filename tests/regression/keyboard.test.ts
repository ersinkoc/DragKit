/**
 * Regression tests for the keyboard sensor in its default (fixed-step) mode
 * and for the screen reader announcements.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDragKit, type DragKitKernel } from '../../src'
import { keyboardSensor } from '../../src/plugins'
import { key, layout, trackListeners } from '../helpers/dom'

let kernel: DragKitKernel | null = null

function box(id: string, left: number, top: number, width = 100, height = 40): HTMLElement {
  const element = document.createElement('div')
  element.id = id
  element.tabIndex = 0
  document.body.appendChild(element)
  return layout(element, { left, top, width, height })
}

afterEach(async () => {
  await kernel?.destroy()
  kernel = null
  document.body.innerHTML = ''
})

function liveRegion(): HTMLElement {
  return document.querySelector('[aria-live]') as HTMLElement
}

describe('keyboard sensor (fixed-step mode)', () => {
  it('moves the element one step per key press, even when layout reflects the transform', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 10 })] })
    const element = box('card', 0, 0)
    kernel.draggable(element, { id: 'card' })
    key(element, 'Space')
    key(element, 'ArrowRight')
    key(element, 'ArrowRight')
    key(element, 'ArrowRight')
    expect(kernel.getDraggable('card')!.getTransform()).toEqual({ x: 30, y: 0 })
    key(element, 'Escape')
  })

  it('restores an inline transform of the app after a drop, a cancel or a destroy mid-drag', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 10 })] })
    const element = box('card', 0, 0)
    element.style.transform = 'scale(2)'
    const draggable = kernel.draggable(element, { id: 'card' })
    for (const end of ['Space', 'Escape']) {
      key(element, 'Space')
      key(element, 'ArrowRight')
      expect(element.style.transform).toContain('translate')
      key(element, end)
      expect(element.style.transform).toBe('scale(2)')
    }
    key(element, 'Space')
    key(element, 'ArrowRight')
    draggable.destroy()
    expect(element.style.transform).toBe('scale(2)')
    const other = box('other', 0, 100)
    other.style.transform = 'scale(3)'
    kernel.draggable(other, { id: 'other' })
    key(other, 'Space')
    key(other, 'ArrowDown')
    await kernel.destroy()
    kernel = null
    expect(other.style.transform).toBe('scale(3)')
  })

  it('does not hijack Space/Enter typed into controls inside a draggable', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor()] })
    const element = box('card', 0, 0)
    const input = document.createElement('input')
    element.appendChild(input)
    kernel.draggable(element, { id: 'card' })
    const event = key(input, 'Space')
    expect(event.defaultPrevented).toBe(false)
    expect(kernel.isDragging()).toBe(false)
  })

  it('does not drop onto a droppable that rejects the draggable', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 100 })] })
    const element = box('card', 0, 0)
    const zone = box('zone', 100, 0)
    const onDrop = vi.fn()
    kernel.draggable(element, { id: 'card', data: { type: 'card' } })
    kernel.droppable(zone, { id: 'zone', accept: 'image', onDrop })
    const ends: unknown[] = []
    kernel.on('drag:end', (event) => ends.push(event.droppable))
    key(element, 'Space')
    key(element, 'ArrowRight')
    key(element, 'Space')
    expect(ends).toEqual([null])
    expect(onDrop).not.toHaveBeenCalled()
  })

  it('calls the per-draggable and per-droppable callbacks like the pointer sensor', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 100 })] })
    const element = box('card', 0, 0)
    const zone = box('zone', 100, 0)
    const onDragStart = vi.fn()
    const onDragMove = vi.fn()
    const onDragEnd = vi.fn()
    const onDrop = vi.fn()
    const onDragEnter = vi.fn()
    kernel.draggable(element, { id: 'card', onDragStart, onDragMove, onDragEnd })
    kernel.droppable(zone, { id: 'zone', onDrop, onDragEnter })
    key(element, 'Space')
    key(element, 'ArrowRight')
    key(element, 'Enter')
    expect(onDragStart).toHaveBeenCalledTimes(1)
    expect(onDragMove).toHaveBeenCalledTimes(1)
    expect(onDragEnter).toHaveBeenCalledTimes(1)
    expect(onDragEnd).toHaveBeenCalledWith(expect.objectContaining({ dropped: true }))
    expect(onDrop).toHaveBeenCalledTimes(1)
  })

  it('cancels the keyboard drag when focus leaves the draggable', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor()] })
    const element = box('card', 0, 0)
    const elsewhere = box('elsewhere', 0, 200)
    const onDragCancel = vi.fn()
    kernel.draggable(element, { id: 'card', onDragCancel })
    element.focus()
    key(element, 'Space')
    expect(kernel.isDragging()).toBe(true)
    elsewhere.focus()
    element.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: elsewhere }))
    expect(kernel.isDragging()).toBe(false)
    expect(onDragCancel).toHaveBeenCalledWith(expect.objectContaining({ reason: 'blur' }))
  })

  it('announces pick up, movement, drop and cancel without being configured', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor({ moveDistance: 100 })] })
    const element = box('card', 0, 0)
    const zone = box('zone', 100, 0)
    kernel.draggable(element, { id: 'card' })
    kernel.droppable(zone, { id: 'zone' })
    key(element, 'Space')
    expect(liveRegion().textContent).toMatch(/picked up.*card/i)
    key(element, 'ArrowRight')
    expect(liveRegion().textContent).toMatch(/over.*zone/i)
    key(element, 'Space')
    expect(liveRegion().textContent).toMatch(/dropped.*zone/i)
    key(element, 'Space')
    key(element, 'Escape')
    expect(liveRegion().textContent).toMatch(/cancel/i)
  })

  it('writes announcements as text, never as HTML', async () => {
    kernel = await createDragKit({ plugins: [keyboardSensor()] })
    const element = box('card', 0, 0)
    kernel.draggable(element, { id: '<img src=x onerror=alert(1)>' })
    key(element, 'Space')
    expect(liveRegion().querySelector('img')).toBeNull()
    expect(liveRegion().textContent).toContain('<img')
  })

  it('removes its document listener and live region on destroy', async () => {
    const tracker = trackListeners(document)
    try {
      kernel = await createDragKit({ plugins: [keyboardSensor()] })
      expect(tracker.active()).toContain('keydown')
      const element = box('card', 0, 0)
      kernel.draggable(element, { id: 'card' })
      key(element, 'Space')
      await kernel.destroy()
      kernel = null
      expect(tracker.active()).toEqual([])
      expect(document.querySelector('[aria-live]')).toBeNull()
    } finally {
      tracker.restore()
    }
  })
})
