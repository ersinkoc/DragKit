/**
 * Pointer Sensor Plugin
 * Mouse, pen and touch pointer handling
 */

import type { Plugin, Kernel, Position, DraggableInstance, DroppableInstance } from '../../types'
import { changeDropTarget } from './drop-target'
import { clampDelta, resolveBounds } from '../../utils/geometry'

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
  }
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
  rect: DOMRect | null
  bounds: DOMRect | null
  timer: ReturnType<typeof setTimeout> | null
  event: PointerEvent
}

class PointerSensor {
  private gesture: Gesture | null = null
  private over: DroppableInstance | null = null
  private listeners: AbortController | null = null
  private unsubscribe: () => void

  constructor(private kernel: Kernel) {
    document.addEventListener('pointerdown', this.down)
    // A drag cancelled elsewhere (its draggable was destroyed) ends the gesture.
    this.unsubscribe = kernel.on('drag:cancel', event => {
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
    if (this.gesture || event.button !== 0 || event.defaultPrevented || !(event.target instanceof Element)) return
    if (!this.accepts(event.pointerType) || this.kernel.isDragging()) return
    const element = event.target.closest<HTMLElement>('[data-draggable-id]')
    if (!element) return
    const draggable = this.kernel.getDraggable(element.dataset.draggableId ?? '')
    if (!draggable || draggable.element !== element || draggable.isDisabled() || draggable.isDragging()) return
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
      rect: null,
      bounds: null,
      timer: null,
      event
    }
    this.listeners = new AbortController()
    const { signal } = this.listeners
    document.addEventListener('pointermove', this.update, { signal })
    document.addEventListener('pointerup', this.update, { signal })
    document.addEventListener('pointercancel', this.update, { signal })
    document.addEventListener('keydown', this.keydown, { signal })
    window.addEventListener('blur', this.blur, { signal })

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
    if (this.kernel.isDragging() || this.kernel.getDraggable(gesture.draggable.id) !== gesture.draggable) {
      this.finish()
      return
    }
    gesture.active = true
    const { draggable, start, event } = gesture
    const bounds = draggable.options.bounds
    if (bounds) {
      gesture.rect = draggable.element.getBoundingClientRect()
      gesture.bounds = resolveBounds(bounds, draggable.element)
    }
    const dragStart = { type: 'drag:start' as const, draggable, position: start, timestamp: Date.now(), originalEvent: event }
    this.kernel.emit(dragStart)
    draggable.options.onDragStart?.(dragStart)
  }

  private keydown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.gesture) return
    if (this.gesture.active) event.preventDefault()
    this.cancel('escape', null)
  }

  private blur = (): void => {
    this.cancel('blur', null)
  }

  private update = (originalEvent: PointerEvent): void => {
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== originalEvent.pointerId) return
    if (originalEvent.type === 'pointercancel') {
      this.cancel('programmatic', originalEvent)
      return
    }
    const { draggable, start } = gesture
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
      x: axis === 'y' ? 0 : position.x - start.x,
      y: axis === 'x' ? 0 : position.y - start.y
    }
    if (gesture.rect && gesture.bounds) delta = clampDelta(delta, gesture.rect, gesture.bounds)
    if (delta.x !== 0 || delta.y !== 0) gesture.moved = true
    draggable.setTransform(delta)
    const droppable = position.x === start.x && position.y === start.y
      ? null
      : this.kernel.detectCollision(draggable, position)
    if (originalEvent.type === 'pointermove') {
      const move = { ...base, type: 'drag:move' as const, delta }
      this.kernel.emit(move)
      draggable.options.onDragMove?.(move)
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
    draggable.options.onDragEnd?.(end)
    if (droppable) droppable.options.onDrop?.({ ...end, droppable })
  }

  private cancel(reason: 'escape' | 'blur' | 'programmatic', originalEvent: PointerEvent | null): void {
    const gesture = this.gesture
    if (!gesture) return
    if (!gesture.active) {
      this.finish()
      return
    }
    const { draggable, start } = gesture
    const timestamp = Date.now()
    if (this.over) {
      changeDropTarget(this.kernel, { draggable, position: start, timestamp, originalEvent }, this.over, null)
    }
    this.finish()
    const cancel = { type: 'drag:cancel' as const, draggable, timestamp, originalEvent, reason }
    this.kernel.emit(cancel)
    draggable.options.onDragCancel?.(cancel)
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
