/**
 * Keyboard Sensor Plugin
 * Keyboard navigation for accessibility
 */

import { changeDropTarget } from '../core/drop-target'
import type {
  Plugin,
  Kernel,
  Sensor,
  DraggableInstance,
  DroppableInstance,
  Position,
  DragCancelEvent,
  DragEndEvent,
  DragStartEvent,
} from '../../types'
import { getCenter } from '../../utils/geometry'
import { directionalTarget } from './keyboard-targets'
import { callUser } from '../../utils/callback'

export interface KeyboardCodes {
  start?: string[]
  cancel?: string[]
  up?: string[]
  down?: string[]
  left?: string[]
  right?: string[]
}

export interface KeyboardAnnouncements {
  onDragStart?: (draggable: DraggableInstance) => string
  onDragOver?: (droppable: DroppableInstance | null, draggable: DraggableInstance) => string
  onDragEnd?: (
    dropped: boolean,
    droppable: DroppableInstance | null,
    draggable: DraggableInstance
  ) => string
  onDragCancel?: (draggable: DraggableInstance) => string
}

export interface KeyboardSensorOptions {
  /** Pixels moved per arrow key press in fixed-step mode (default 10). */
  moveDistance?: number
  /** Select the next visible drop target by direction instead of moving a fixed number of pixels. */
  directionalTargets?: boolean
  keyboardCodes?: KeyboardCodes
  /**
   * Messages written to a polite `aria-live` region. Defaults describe pick up,
   * hover, drop and cancel; override any of them, or pass `false` to stay silent.
   */
  announcements?: KeyboardAnnouncements | false
}

const defaultKeyboardCodes: Required<KeyboardCodes> = {
  start: ['Space', 'Enter'],
  cancel: ['Escape'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
}

const defaultAnnouncements: Required<KeyboardAnnouncements> = {
  onDragStart: (draggable) => `Picked up draggable item ${draggable.id}.`,
  onDragOver: (droppable, draggable) =>
    droppable
      ? `Draggable item ${draggable.id} is over droppable area ${droppable.id}.`
      : `Draggable item ${draggable.id} is no longer over a droppable area.`,
  onDragEnd: (dropped, droppable, draggable) =>
    dropped && droppable
      ? `Draggable item ${draggable.id} was dropped over droppable area ${droppable.id}.`
      : `Draggable item ${draggable.id} was dropped.`,
  onDragCancel: (draggable) =>
    `Dragging was cancelled. Draggable item ${draggable.id} was dropped.`,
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
  /** Inline transform of the element before the drag (the app's own), restored afterwards. */
  private transform = ''
  private over: DroppableInstance | null = null
  private moveDistance: number
  private codes: Required<KeyboardCodes>
  private announcer: HTMLElement | null = null
  private announcements: KeyboardAnnouncements | null
  private gesture: AbortController | null = null
  private unsubscribe: (() => void) | null = null

  constructor(
    private kernel: Kernel,
    private options: KeyboardSensorOptions = {}
  ) {
    this.moveDistance = options.moveDistance ?? 10
    this.codes = { ...defaultKeyboardCodes, ...options.keyboardCodes }
    this.announcements =
      options.announcements === false ? null : { ...defaultAnnouncements, ...options.announcements }
  }

  attach(_kernel: Kernel): void {
    document.addEventListener('keydown', this.handleKeyDown)
    // A drag cancelled elsewhere (its draggable was destroyed) ends the gesture.
    this.unsubscribe = this.kernel.on('drag:cancel', (event) => {
      if (this.active && event.draggable === this.currentDraggable) this.deactivate()
    })
    this.createAnnouncer()
  }

  detach(): void {
    document.removeEventListener('keydown', this.handleKeyDown)
    this.unsubscribe?.()
    this.unsubscribe = null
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
    if (!draggable || draggable.isDisabled() || this.kernel.isDragging()) return

    this.active = true
    this.currentDraggable = draggable
    this.transform = element.style.transform
    this.currentPosition = getCenter(element.getBoundingClientRect())
    this.startPosition = this.currentPosition

    // Focus leaving the item ends the gesture.
    this.gesture = new AbortController()
    document.addEventListener('focusout', this.handleFocusOut, { signal: this.gesture.signal })

    const start: DragStartEvent = {
      type: 'drag:start',
      draggable,
      position: this.currentPosition,
      timestamp: Date.now(),
      originalEvent: event instanceof KeyboardEvent ? event : null,
    }
    this.kernel.emit(start)
    callUser('onDragStart', draggable.options.onDragStart, start)

    this.announce(callUser('announcements.onDragStart', this.announcements?.onDragStart, draggable))
  }

  deactivate(): void {
    // Only DragKit's translate is removed: an inline transform of the app comes back.
    if (this.active && this.currentDraggable) {
      this.currentDraggable.element.style.transform = this.transform
    }
    this.transform = ''
    this.gesture?.abort()
    this.gesture = null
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

  private handleFocusOut = (e: FocusEvent): void => {
    const element = this.currentDraggable?.element
    if (!element) return
    const next = e.relatedTarget
    if (next instanceof Node && element.contains(next)) return
    this.cancel('blur')
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    const target = e.target
    if (!(target instanceof HTMLElement)) return

    if (!this.active) {
      const draggableEl = target.closest<HTMLElement>('[data-draggable-id]')
      if (!draggableEl || !this.codes.start.includes(e.code) || e.repeat) return
      const item = this.kernel.getDraggable(draggableEl.dataset.draggableId ?? '')
      if (!item || item.element !== draggableEl || item.isDisabled() || this.kernel.isDragging())
        return
      // Only the item itself (or its handle) starts a drag, never a control inside it.
      const handle = item.options.handle
      const trigger = typeof handle === 'string' ? target.closest(handle) : handle
      if (
        handle
          ? !trigger?.contains(target) || !draggableEl.contains(trigger)
          : target !== draggableEl
      )
        return
      e.preventDefault()
      this.activate(draggableEl, e)
      return
    }

    if (e.code === 'Tab' || !this.currentDraggable?.element.contains(target)) {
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
      if (!e.repeat) this.drop(e)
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
      else this.move(delta, e)
    }
  }

  private move(step: Position, originalEvent: KeyboardEvent): void {
    const draggable = this.currentDraggable
    if (!draggable) return

    this.currentPosition = {
      x: this.currentPosition.x + step.x,
      y: this.currentPosition.y + step.y,
    }
    const position = this.currentPosition
    const delta = { x: position.x - this.startPosition.x, y: position.y - this.startPosition.y }
    draggable.setTransform(delta)

    const move = {
      type: 'drag:move' as const,
      draggable,
      position,
      delta,
      timestamp: Date.now(),
      originalEvent,
    }
    this.kernel.emit(move)
    callUser('onDragMove', draggable.options.onDragMove, move)

    const droppable = this.kernel.detectCollision(draggable, position)
    const changed = droppable !== this.over
    changeDropTarget(this.kernel, move, this.over, droppable)
    this.over = droppable
    if (changed)
      this.announce(
        callUser('announcements.onDragOver', this.announcements?.onDragOver, droppable, draggable)
      )
  }

  private moveToTarget(direction: Position, originalEvent: KeyboardEvent): void {
    const draggable = this.currentDraggable
    if (!draggable) return
    const found = directionalTarget(
      draggable,
      this.currentPosition,
      direction,
      this.kernel.getDroppables().values()
    )
    if (!found) return
    const { target, center } = found
    const delta = { x: center.x - this.startPosition.x, y: center.y - this.startPosition.y }
    this.currentPosition = center
    draggable.setTransform(delta)
    const timestamp = Date.now()
    const move = {
      type: 'drag:move' as const,
      draggable,
      position: center,
      delta,
      timestamp,
      originalEvent,
    }
    this.kernel.emit(move)
    callUser('onDragMove', draggable.options.onDragMove, move)
    changeDropTarget(this.kernel, move, this.over, target)
    this.over = target
    this.announce(
      callUser('announcements.onDragOver', this.announcements?.onDragOver, target, draggable)
    )
  }

  private drop(originalEvent: KeyboardEvent): void {
    const draggable = this.currentDraggable
    if (!draggable) return

    const droppable = this.options.directionalTargets
      ? this.validTarget(draggable)
      : this.kernel.detectCollision(draggable, this.currentPosition)
    const position = this.currentPosition
    if (this.over) {
      changeDropTarget(
        this.kernel,
        { draggable, position, timestamp: Date.now(), originalEvent },
        this.over,
        null
      )
    }

    draggable.resetTransform()
    this.deactivate()
    const event: DragEndEvent = {
      type: 'drag:end',
      draggable,
      droppable,
      position,
      dropped: droppable !== null,
      timestamp: Date.now(),
      originalEvent,
    }
    this.kernel.emit(event)
    callUser('onDragEnd', draggable.options.onDragEnd, event)
    if (droppable) callUser('onDrop', droppable.options.onDrop, { ...event, droppable })

    this.announce(
      callUser(
        'announcements.onDragEnd',
        this.announcements?.onDragEnd,
        droppable !== null,
        droppable,
        draggable
      )
    )
  }

  private validTarget(draggable: DraggableInstance): DroppableInstance | null {
    const target = this.over && this.kernel.getDroppable(this.over.id)
    return target && target.element.isConnected && target.canAccept(draggable) ? target : null
  }

  private cancel(reason: DragCancelEvent['reason']): void {
    const draggable = this.currentDraggable
    if (!draggable) return

    if (this.over) {
      changeDropTarget(
        this.kernel,
        { draggable, position: this.startPosition, timestamp: Date.now(), originalEvent: null },
        this.over,
        null
      )
    }
    draggable.resetTransform()
    this.deactivate()
    const event: DragCancelEvent = {
      type: 'drag:cancel',
      draggable,
      reason,
      timestamp: Date.now(),
      originalEvent: null,
    }
    this.kernel.emit(event)
    callUser('onDragCancel', draggable.options.onDragCancel, event)

    this.announce(
      callUser('announcements.onDragCancel', this.announcements?.onDragCancel, draggable)
    )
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

  /** Messages are written as text, so ids and labels are never parsed as HTML. */
  private announce(message: string | undefined): void {
    if (this.announcer && message) this.announcer.textContent = message
  }
}

export function keyboardSensor(
  options: KeyboardSensorOptions = {}
): Plugin & { api?: KeyboardSensorAPI } {
  let sensorInstance: KeyboardSensorImpl | null = null

  return {
    name: 'keyboard-sensor',
    version: '1.0.0',
    type: 'optional',

    install(kernel: Kernel) {
      sensorInstance = new KeyboardSensorImpl(kernel, options)
      sensorInstance.attach(kernel)
      ;(this as { api?: unknown }).api = sensorInstance
    },

    uninstall() {
      if (sensorInstance) {
        sensorInstance.detach()
        sensorInstance = null
      }
    },
  }
}

export type { KeyboardSensorAPI }
