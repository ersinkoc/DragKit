/**
 * Keyboard Sensor Plugin
 * Keyboard navigation for accessibility
 */

import type { Plugin, Kernel, Sensor, DraggableInstance, DroppableInstance, Position, DragCancelEvent, DragEndEvent, DragStartEvent } from '../../types'
import { getCenter } from '../../utils/geometry'
import { directionalTarget } from './keyboard-targets'

export interface KeyboardCodes {
  start?: string[]
  cancel?: string[]
  up?: string[]
  down?: string[]
  left?: string[]
  right?: string[]
}

export interface KeyboardSensorOptions {
  moveDistance?: number
  /** Select the next visible drop target by direction instead of moving a fixed number of pixels. */
  directionalTargets?: boolean
  keyboardCodes?: KeyboardCodes
  announcements?: {
    onDragStart?: (draggable: DraggableInstance) => string
    onDragOver?: (droppable: any) => string
    onDragEnd?: (dropped: boolean) => string
  }
}

const defaultKeyboardCodes: Required<KeyboardCodes> = {
  start: ['Space', 'Enter'],
  cancel: ['Escape'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight']
}

interface KeyboardSensorAPI {
  isActive(): boolean
  setMoveDistance(distance: number): void
  getMoveDistance(): number
}

class KeyboardSensorImpl implements Sensor, KeyboardSensorAPI {
  type = 'keyboard' as const
  private active = false
  private currentDraggable: DraggableInstance | null = null
  private currentPosition: Position = { x: 0, y: 0 }
  private startPosition: Position = { x: 0, y: 0 }
  private over: DroppableInstance | null = null
  private moveDistance: number
  private codes: Required<KeyboardCodes>
  private announcer: HTMLElement | null = null
  private options: KeyboardSensorOptions

  constructor(
    private kernel: Kernel,
    options: KeyboardSensorOptions = {}
  ) {
    this.moveDistance = options.moveDistance ?? 10
    this.codes = { ...defaultKeyboardCodes, ...options.keyboardCodes }
    this.options = options
  }

  attach(_kernel: Kernel): void {
    document.addEventListener('keydown', this.handleKeyDown)
    this.createAnnouncer()
  }

  detach(): void {
    document.removeEventListener('keydown', this.handleKeyDown)
    if (this.active) this.cancel('programmatic')
    this.removeAnnouncer()
  }

  isActive(): boolean {
    return this.active
  }

  activate(element: HTMLElement, event: Event): void {
    const id = element.getAttribute('data-draggable-id')
    if (!id) return

    const draggable = this.kernel.getDraggable(id)
    if (!draggable || draggable.isDisabled()) return

    this.active = true
    this.currentDraggable = draggable
    const rect = element.getBoundingClientRect()
    this.currentPosition = this.options.directionalTargets ? getCenter(rect) : { x: rect.left, y: rect.top }
    this.startPosition = this.currentPosition

    const start: DragStartEvent = {
      type: 'drag:start',
      draggable,
      position: this.currentPosition,
      timestamp: Date.now(),
      originalEvent: this.options.directionalTargets && event instanceof KeyboardEvent ? event : null
    }
    this.kernel.emit(start)
    if (this.options.directionalTargets) draggable.options.onDragStart?.(start)

    this.announce('onDragStart', draggable)
  }

  deactivate(): void {
    this.over?.setOver(false)
    this.over = null
    this.active = false
    this.currentDraggable = null
    this.currentPosition = { x: 0, y: 0 }
  }

  setMoveDistance(distance: number): void {
    this.moveDistance = distance
  }

  getMoveDistance(): number {
    return this.moveDistance
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target
    if (!(target instanceof HTMLElement)) return
    const draggableEl = target.closest<HTMLElement>('[data-draggable-id]')

    if (!this.active) {
      // Check if we should start dragging
      if (draggableEl && this.codes.start.includes(e.code)) {
        if (this.options.directionalTargets) {
          const item = this.kernel.getDraggable(draggableEl.dataset.draggableId ?? '')
          if (!item || item.element !== draggableEl || item.isDisabled() || this.kernel.isDragging() || e.repeat) return
          const handle = item.options.handle
          const trigger = typeof handle === 'string' ? target.closest(handle) : handle
          if (handle ? !trigger?.contains(target) || !draggableEl.contains(trigger) : target !== draggableEl) return
        }
        e.preventDefault()
        this.activate(draggableEl, e)
      }
      return
    }

    if (this.options.directionalTargets && (
      e.code === 'Tab' || !this.currentDraggable?.element.contains(target)
    )) {
      this.cancel('blur')
      return
    }

    // Handle active drag
    if (this.codes.cancel.includes(e.code)) {
      e.preventDefault()
      this.cancel('escape')
      return
    }

    if (this.codes.start.includes(e.code)) {
      e.preventDefault()
      if (!this.options.directionalTargets || !e.repeat) this.drop(e)
      return
    }

    // Movement
    const delta = { x: 0, y: 0 }

    if (this.codes.up.includes(e.code)) {
      delta.y = -this.moveDistance
    } else if (this.codes.down.includes(e.code)) {
      delta.y = this.moveDistance
    } else if (this.codes.left.includes(e.code)) {
      delta.x = -this.moveDistance
    } else if (this.codes.right.includes(e.code)) {
      delta.x = this.moveDistance
    }

    if (delta.x !== 0 || delta.y !== 0) {
      e.preventDefault()
      if (this.options.directionalTargets) this.moveToTarget(delta, e)
      else this.move(delta)
    }
  }

  private move(delta: Position): void {
    if (!this.currentDraggable) return

    this.currentPosition = {
      x: this.currentPosition.x + delta.x,
      y: this.currentPosition.y + delta.y
    }

    this.currentDraggable.setTransform({
      x: this.currentPosition.x - this.currentDraggable.getPosition().x,
      y: this.currentPosition.y - this.currentDraggable.getPosition().y
    })

    this.kernel.emit({
      type: 'drag:move',
      draggable: this.currentDraggable,
      position: this.currentPosition,
      delta,
      timestamp: Date.now(),
      originalEvent: null
    })

    // Check for droppable
    const droppable = this.kernel.detectCollision(this.currentDraggable)
    this.announce('onDragOver', droppable)
  }

  private moveToTarget(direction: Position, originalEvent: KeyboardEvent): void {
    const draggable = this.currentDraggable
    if (!draggable) return
    const found = directionalTarget(draggable, this.currentPosition, direction, this.kernel.getDroppables().values())
    if (!found) return
    const { target, center } = found
    const delta = { x: center.x - this.startPosition.x, y: center.y - this.startPosition.y }
    this.currentPosition = center
    draggable.setTransform(delta)
    const timestamp = Date.now()
    const move = { type: 'drag:move' as const, draggable, position: center, delta, timestamp, originalEvent }
    this.kernel.emit(move)
    draggable.options.onDragMove?.(move)
    if (this.over && this.over !== target) {
      this.over.setOver(false)
      const leave = { type: 'drag:leave' as const, draggable, droppable: this.over, timestamp, originalEvent }
      this.kernel.emit(leave)
      this.over.options.onDragLeave?.(leave)
    }
    if (this.over !== target) {
      target.setOver(true)
      const enter = { type: 'drag:enter' as const, draggable, droppable: target, timestamp, originalEvent }
      this.kernel.emit(enter)
      target.options.onDragEnter?.(enter)
    }
    this.over = target
    const over = { type: 'drag:over' as const, draggable, droppable: target, position: center, timestamp, originalEvent }
    this.kernel.emit(over)
    target.options.onDragOver?.(over)
    this.announce('onDragOver', target)
  }

  private drop(originalEvent: KeyboardEvent): void {
    if (!this.currentDraggable) return

    const directional = this.options.directionalTargets
    const target = this.over && this.kernel.getDroppable(this.over.id)
    const droppable = directional
      ? target?.element.isConnected && target.canAccept(this.currentDraggable) ? target : null
      : this.kernel.detectCollision(this.currentDraggable)

    const event: DragEndEvent = {
      type: 'drag:end',
      draggable: this.currentDraggable,
      droppable,
      position: this.currentPosition,
      dropped: droppable !== null,
      timestamp: Date.now(),
      originalEvent: directional ? originalEvent : null
    }
    this.kernel.emit(event)
    if (directional) {
      this.currentDraggable.options.onDragEnd?.(event)
      if (droppable) droppable.options.onDrop?.({ ...event, droppable })
    }

    this.announce('onDragEnd', droppable !== null)
    this.currentDraggable.resetTransform()
    this.deactivate()
  }

  private cancel(reason: DragCancelEvent['reason']): void {
    if (!this.currentDraggable) return

    const event: DragCancelEvent = {
      type: 'drag:cancel',
      draggable: this.currentDraggable,
      reason,
      timestamp: Date.now(),
      originalEvent: null
    }
    this.kernel.emit(event)
    if (this.options.directionalTargets) this.currentDraggable.options.onDragCancel?.(event)

    this.currentDraggable.resetTransform()
    this.deactivate()
  }

  private createAnnouncer(): void {
    this.announcer = document.createElement('div')
    this.announcer.setAttribute('role', 'status')
    this.announcer.setAttribute('aria-live', 'polite')
    this.announcer.setAttribute('aria-atomic', 'true')
    this.announcer.style.cssText = `
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    `
    document.body.appendChild(this.announcer)
  }

  private removeAnnouncer(): void {
    if (this.announcer) {
      this.announcer.remove()
      this.announcer = null
    }
  }

  private announce(type: keyof NonNullable<KeyboardSensorOptions['announcements']>, data: any): void {
    if (!this.announcer || !this.options.announcements) return

    const getMessage = this.options.announcements[type]
    if (getMessage) {
      this.announcer.textContent = getMessage(data)
    }
  }
}

export function keyboardSensor(options: KeyboardSensorOptions = {}): Plugin & { api?: KeyboardSensorAPI } {
  let sensorInstance: KeyboardSensorImpl | null = null

  return {
    name: 'keyboard-sensor',
    version: '1.0.0',
    type: 'optional',

    install(kernel: Kernel) {
      sensorInstance = new KeyboardSensorImpl(kernel, options)
      sensorInstance.attach(kernel)
      ;(this as any).api = sensorInstance
    },

    uninstall() {
      if (sensorInstance) {
        sensorInstance.detach()
        sensorInstance = null
      }
    }
  }
}

export type { KeyboardSensorAPI }
