/**
 * Pointer Sensor Plugin
 * Mouse, pen and touch pointer handling
 */

import type { Plugin, Kernel, Position, DraggableInstance, DroppableInstance } from '../../types'
import { changeDropTarget } from './drop-target'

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

class PointerSensor {
  private gesture: { draggable: DraggableInstance; start: Position; pointerId: number; transform: string } | null = null
  private over: DroppableInstance | null = null
  private listeners: AbortController | null = null

  constructor(private kernel: Kernel) {
    document.addEventListener('pointerdown', this.down)
  }

  detach(): void {
    document.removeEventListener('pointerdown', this.down)
    this.finish()
  }

  private down = (event: PointerEvent): void => {
    if (this.gesture || event.button !== 0 || event.defaultPrevented || !(event.target instanceof Element)) return
    const element = event.target.closest<HTMLElement>('[data-draggable-id]')
    if (!element) return
    const draggable = this.kernel.getDraggable(element.dataset.draggableId ?? '')
    if (!draggable || draggable.element !== element || draggable.isDisabled() || draggable.isDragging()) return
    const handle = draggable.options.handle
    const grip = typeof handle === 'string' ? element.querySelector(handle) : handle
    if (handle && !grip?.contains(event.target)) return

    const position = { x: event.clientX, y: event.clientY }
    this.gesture = { draggable, pointerId: event.pointerId, start: position, transform: element.style.transform }
    this.listeners = new AbortController()
    const { signal } = this.listeners
    document.addEventListener('pointermove', this.update, { signal })
    document.addEventListener('pointerup', this.update, { signal })
    document.addEventListener('pointercancel', this.update, { signal })
    window.addEventListener('blur', () => this.cancel('blur', null), { signal })
    const start = { type: 'drag:start' as const, draggable, position, timestamp: Date.now(), originalEvent: event }
    this.kernel.emit(start)
    draggable.options.onDragStart?.(start)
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
    const timestamp = Date.now()
    const base = { draggable, position, timestamp, originalEvent }
    const axis = draggable.options.axis
    const delta = {
      x: axis === 'y' ? 0 : position.x - start.x,
      y: axis === 'x' ? 0 : position.y - start.y
    }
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
    this.finish()
    const end = { ...base, type: 'drag:end' as const, droppable, dropped: droppable !== null }
    this.kernel.emit(end)
    draggable.options.onDragEnd?.(end)
    if (droppable) droppable.options.onDrop?.({ ...end, droppable })
  }

  private cancel(reason: 'blur' | 'programmatic', originalEvent: PointerEvent | null): void {
    const gesture = this.gesture
    if (!gesture) return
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
    if (this.gesture) {
      const { draggable, transform } = this.gesture
      draggable.resetTransform()
      draggable.element.style.transform = transform
    }
    this.gesture = null
    this.over?.setOver(false)
    this.over = null
  }
}
