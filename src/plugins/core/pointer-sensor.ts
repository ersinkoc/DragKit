/**
 * Pointer Sensor Plugin
 * Mouse, pen and touch pointer handling
 */

import type { Plugin, Kernel, Position, DraggableInstance, DroppableInstance } from '../../types'
import { changeDropTarget } from './drop-target'
import { clampDelta, resolveBounds, slotOf } from '../../utils/geometry'
import { callUser } from '../../utils/callback'

export const pointerSensorPlugin: Plugin & { sensor?: PointerSensor } = {
  name: 'pointer-sensor',
  version: '1.0.0',
  type: 'core',

  install(kernel) {
    this.sensor = new PointerSensor(kernel)
  },

  uninstall() {
    this.sensor?.detach()
    delete this.sensor
  },
}

/** Movement (px) that aborts a pending `delay` activation when no `distance` is set. */
const DELAY_TOLERANCE = 5

interface Gesture {
  draggable: DraggableInstance
  pointerId: number
  start: Position
  transform: string
  active: boolean
  moved: boolean
  timer: ReturnType<typeof setTimeout> | null
  /** pointerdown, then the latest pointermove (replayed when the page scrolls under a still pointer). */
  event: PointerEvent
  /** Untransformed box of the element when the drag started. */
  origin: DOMRect | null
  /** How far scrolling has moved the element since the drag started. */
  scroll: Position
}

class PointerSensor {
  private gesture: Gesture | null = null
  private over: DroppableInstance | null = null
  private listeners: AbortController | null = null
  private unsubscribe: () => void

  constructor(private kernel: Kernel) {
    document.addEventListener('pointerdown', this.down)
    // A drag cancelled elsewhere (its draggable was destroyed) ends the gesture.
    this.unsubscribe = kernel.on('drag:cancel', (event) => {
      if (this.gesture?.draggable === event.draggable) this.finish()
    })
  }

  detach(): void {
    document.removeEventListener('pointerdown', this.down)
    this.unsubscribe()
    this.cancel('programmatic', null)
    this.finish()
  }

  /** `sensors: ['pointer']` covers mouse and pen, `'touch'` covers touch pointers. */
  private accepts(pointerType: string): boolean {
    const sensors = this.kernel.getOptions?.().sensors
    if (!sensors) return true
    return sensors.includes(pointerType === 'touch' ? 'touch' : 'pointer')
  }

  private down = (event: PointerEvent): void => {
    if (
      this.gesture ||
      event.button !== 0 ||
      event.defaultPrevented ||
      !(event.target instanceof Element)
    )
      return
    if (!this.accepts(event.pointerType) || this.kernel.isDragging()) return
    const element = event.target.closest<HTMLElement>('[data-draggable-id]')
    if (!element) return
    const draggable = this.kernel.getDraggable(element.dataset.draggableId ?? '')
    if (
      !draggable ||
      draggable.element !== element ||
      draggable.isDisabled() ||
      draggable.isDragging()
    )
      return
    const handle = draggable.options.handle
    const grip = typeof handle === 'string' ? element.querySelector(handle) : handle
    if (handle && !grip?.contains(event.target)) return

    const { delay = 0, distance = 0 } = draggable.options
    this.gesture = {
      draggable,
      pointerId: event.pointerId,
      start: { x: event.clientX, y: event.clientY },
      transform: element.style.transform,
      active: false,
      moved: false,
      timer: null,
      event,
      origin: null,
      scroll: { x: 0, y: 0 },
    }
    this.listeners = new AbortController()
    const { signal } = this.listeners
    document.addEventListener('pointermove', this.update, { signal })
    document.addEventListener('pointerup', this.update, { signal })
    document.addEventListener('pointercancel', this.update, { signal })
    document.addEventListener('keydown', this.keydown, { signal })
    window.addEventListener('blur', this.blur, { signal })
    // Scroll events do not bubble: capture them from every scroll container.
    document.addEventListener('scroll', this.scrolled, { signal, capture: true })

    if (delay > 0) {
      this.gesture.timer = setTimeout(() => this.activate(), delay)
    } else if (distance <= 0) {
      this.activate()
    }
  }

  private activate(): void {
    const gesture = this.gesture
    if (!gesture || gesture.active) return
    if (gesture.timer !== null) clearTimeout(gesture.timer)
    gesture.timer = null
    if (
      this.kernel.isDragging() ||
      this.kernel.getDraggable(gesture.draggable.id) !== gesture.draggable
    ) {
      this.finish()
      return
    }
    gesture.active = true
    const { draggable, start, event } = gesture
    gesture.origin = slotOf(draggable.element)
    const dragStart = {
      type: 'drag:start' as const,
      draggable,
      position: start,
      timestamp: Date.now(),
      originalEvent: event,
    }
    this.kernel.emit(dragStart)
    callUser('onDragStart', draggable.options.onDragStart, dragStart)
  }

  private keydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.gesture) return
    if (this.gesture.active) event.preventDefault()
    this.cancel('escape', null)
  }

  private blur = (): void => {
    this.cancel('blur', null)
  }

  /**
   * A container scrolled under the pointer: move the element along and re-evaluate the drop target.
   * Also called by auto-scroll right after it scrolls, so the element does not trail the
   * pointer by a frame (the browser fires `scroll` only in the next frame).
   */
  scrolled = (): void => {
    const gesture = this.gesture
    // `origin` is set once the drag is active.
    if (!gesture?.origin) return
    const now = slotOf(gesture.draggable.element)
    const scroll = { x: gesture.origin.left - now.left, y: gesture.origin.top - now.top }
    if (scroll.x === gesture.scroll.x && scroll.y === gesture.scroll.y) return
    gesture.scroll = scroll
    this.update(gesture.event, true)
  }

  /** Pointer input; `replay` re-applies the last pointer position after a scroll. */
  private update = (originalEvent: PointerEvent, replay = false): void => {
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== originalEvent.pointerId) return
    if (originalEvent.type === 'pointercancel') {
      this.cancel('programmatic', originalEvent)
      return
    }
    const { draggable, start, scroll } = gesture
    const position = { x: originalEvent.clientX, y: originalEvent.clientY }

    if (!gesture.active) {
      if (originalEvent.type !== 'pointermove') {
        this.finish()
        return
      }
      const { delay = 0, distance = 0 } = draggable.options
      const travelled = Math.hypot(position.x - start.x, position.y - start.y)
      if (delay > 0) {
        if (travelled > (distance || DELAY_TOLERANCE)) this.finish()
        return
      }
      if (travelled < distance) return
      this.activate()
      if (!this.gesture) return
    }

    const timestamp = Date.now()
    const base = { draggable, position, timestamp, originalEvent }
    const axis = draggable.options.axis
    let delta = {
      x: axis === 'y' ? 0 : position.x - start.x + scroll.x,
      y: axis === 'x' ? 0 : position.y - start.y + scroll.y,
    }
    // Measured now, not at drag start: the page, the list or the bounds may have scrolled.
    const box =
      draggable.options.bounds && resolveBounds(draggable.options.bounds, draggable.element)
    if (box) delta = clampDelta(delta, slotOf(draggable.element), box)
    if (delta.x !== 0 || delta.y !== 0) gesture.moved = true
    draggable.setTransform(delta)
    const droppable =
      position.x === start.x && position.y === start.y && !scroll.x && !scroll.y
        ? null
        : this.kernel.detectCollision(draggable, position)
    if (replay || originalEvent.type === 'pointermove') {
      gesture.event = originalEvent
      const move = { ...base, type: 'drag:move' as const, delta, scroll }
      this.kernel.emit(move)
      callUser('onDragMove', draggable.options.onDragMove, move)
      changeDropTarget(this.kernel, base, this.over, droppable)
      this.over = droppable
      return
    }

    if (this.over) changeDropTarget(this.kernel, base, this.over, null)
    const moved = gesture.moved
    this.finish()
    if (moved) suppressNextClick()
    const end = { ...base, type: 'drag:end' as const, droppable, dropped: droppable !== null }
    this.kernel.emit(end)
    callUser('onDragEnd', draggable.options.onDragEnd, end)
    if (droppable) callUser('onDrop', droppable.options.onDrop, { ...end, droppable })
  }

  private cancel(
    reason: 'escape' | 'blur' | 'programmatic',
    originalEvent: PointerEvent | null
  ): void {
    const gesture = this.gesture
    if (!gesture) return
    if (!gesture.active) {
      this.finish()
      return
    }
    const { draggable, start } = gesture
    const timestamp = Date.now()
    if (this.over) {
      changeDropTarget(
        this.kernel,
        { draggable, position: start, timestamp, originalEvent },
        this.over,
        null
      )
    }
    this.finish()
    const cancel = { type: 'drag:cancel' as const, draggable, timestamp, originalEvent, reason }
    this.kernel.emit(cancel)
    callUser('onDragCancel', draggable.options.onDragCancel, cancel)
  }

  private finish(): void {
    this.listeners?.abort()
    this.listeners = null
    const gesture = this.gesture
    if (gesture) {
      if (gesture.timer !== null) clearTimeout(gesture.timer)
      if (gesture.active) {
        gesture.draggable.resetTransform()
        gesture.draggable.element.style.transform = gesture.transform
      }
    }
    this.gesture = null
    this.over?.setOver(false)
    this.over = null
  }
}

/**
 * Browsers fire `click` after a pointer that moved is released over the same
 * element. Swallow that one click so dragging a link or button does not activate it.
 */
function suppressNextClick(): void {
  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
    stop()
  }
  const stop = () => {
    clearTimeout(timer)
    document.removeEventListener('click', swallow, true)
  }
  document.addEventListener('click', swallow, true)
  // The click, if any, is dispatched in the same task as pointerup.
  const timer = setTimeout(stop, 0)
}
