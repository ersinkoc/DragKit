/**
 * Drag Manager Plugin
 * Manages draggable element lifecycle and state
 */

import type {
  Plugin,
  Kernel,
  DraggableOptions,
  DraggableInstance,
  DragData,
  Position,
  Transform,
} from '../../types'

/**
 * Draggable Instance Implementation
 */
class DraggableInstanceImpl implements DraggableInstance {
  private transformValue: Transform | null = null
  private onDestroyCallback: (() => void) | null = null
  private touchActions: Array<[HTMLElement, string]> = []

  constructor(
    public id: string,
    public element: HTMLElement,
    public options: DraggableOptions,
    private kernel: Kernel
  ) {
    // Setup element
    element.setAttribute('data-draggable-id', id)
    element.setAttribute('draggable', 'false') // Prevent native drag

    // Pointer events only reach us on touch screens when the browser does not pan.
    const handle = options.handle
    const grips =
      typeof handle === 'string'
        ? Array.from(element.querySelectorAll<HTMLElement>(handle))
        : handle
          ? [handle]
          : [element]
    for (const grip of grips) {
      this.touchActions.push([grip, grip.style.touchAction])
      grip.style.touchAction = 'none'
    }
  }

  getId(): string {
    return this.id
  }

  getElement(): HTMLElement {
    return this.element
  }

  get data(): DragData {
    return this.options.data ?? {}
  }

  isDragging(): boolean {
    return this.kernel.getActiveDraggable() === this
  }

  isDisabled(): boolean {
    return this.options.disabled ?? false
  }

  getPosition(): Position {
    const rect = this.element.getBoundingClientRect()
    return { x: rect.left, y: rect.top }
  }

  getTransform(): Transform | null {
    return this.transformValue
  }

  setTransform(transform: Transform): void {
    this.transformValue = transform
    this.element.style.transform = `translate3d(${transform.x}px, ${transform.y}px, 0)`
  }

  resetTransform(): void {
    this.transformValue = null
    this.element.style.transform = ''
  }

  enable(): void {
    this.options.disabled = false
  }

  disable(): void {
    this.options.disabled = true
  }

  setOnDestroy(callback: () => void): void {
    this.onDestroyCallback = callback
  }

  destroy(): void {
    this.element.removeAttribute('data-draggable-id')
    this.element.removeAttribute('draggable')
    if (this.options.dragClass) {
      this.element.classList.remove(this.options.dragClass)
    }
    for (const [grip, value] of this.touchActions) grip.style.touchAction = value
    this.touchActions = []
    // Only clear a translate this instance applied: an inline transform of the app stays.
    if (this.transformValue) this.resetTransform()

    // Call the destroy callback to unregister from manager
    if (this.onDestroyCallback) {
      this.onDestroyCallback()
      this.onDestroyCallback = null
    }
  }
}

/**
 * Drag Manager API
 */
interface DragManagerAPI {
  register(element: HTMLElement, options: DraggableOptions): DraggableInstance
  unregister(id: string): void
  get(id: string): DraggableInstance | undefined
  getAll(): Map<string, DraggableInstance>
  getByElement(element: HTMLElement): DraggableInstance | undefined
  getActive(): DraggableInstance | null
  setActive(id: string | null): void
  isDragging(): boolean
}

/**
 * Drag Manager Implementation
 */
class DragManager implements DragManagerAPI {
  private draggables = new Map<string, DraggableInstance>()
  private activeId: string | null = null

  constructor(private kernel: Kernel) {}

  register(element: HTMLElement, options: DraggableOptions): DraggableInstance {
    if (this.draggables.has(options.id)) {
      throw new Error(`Draggable with id "${options.id}" already exists`)
    }

    const instance = new DraggableInstanceImpl(options.id, element, options, this.kernel)

    // Set callback to unregister when destroy is called
    instance.setOnDestroy(() => {
      this.draggables.delete(options.id)
      if (this.activeId === options.id) {
        this.activeId = null
        // The item went away mid-drag: cancel the drag so sensors, drop zones and the cursor reset.
        const cancel = {
          type: 'drag:cancel' as const,
          draggable: instance,
          timestamp: Date.now(),
          originalEvent: null,
          reason: 'programmatic' as const,
        }
        this.kernel.emit(cancel)
        instance.options.onDragCancel?.(cancel)
      }
    })

    this.draggables.set(options.id, instance)

    return instance
  }

  unregister(id: string): void {
    const instance = this.draggables.get(id)
    if (instance) {
      // destroy() will call the onDestroy callback which removes from map
      instance.destroy()
    }
  }

  get(id: string): DraggableInstance | undefined {
    return this.draggables.get(id)
  }

  getAll(): Map<string, DraggableInstance> {
    return new Map(this.draggables)
  }

  getByElement(element: HTMLElement): DraggableInstance | undefined {
    const id = element.getAttribute('data-draggable-id')
    if (!id) return undefined
    return this.draggables.get(id)
  }

  getActive(): DraggableInstance | null {
    return this.activeId ? (this.draggables.get(this.activeId) ?? null) : null
  }

  setActive(id: string | null): void {
    this.activeId = id
  }

  isDragging(): boolean {
    return this.activeId !== null
  }
}

/**
 * Drag Manager Plugin
 */
export const dragManagerPlugin: Plugin & { api?: DragManagerAPI } = {
  name: 'drag-manager',
  version: '1.0.0',
  type: 'core',

  install(kernel: Kernel) {
    const manager = new DragManager(kernel)
    this.api = manager as never
    let cursor: string | null = null

    // Listen to drag events
    kernel.on('drag:start', (event) => {
      const { draggable } = event
      manager.setActive(draggable.id)
      if (draggable.options.dragClass) draggable.element.classList.add(draggable.options.dragClass)
      if (draggable.options.cursorGrabbing && cursor === null) {
        cursor = document.body.style.cursor
        document.body.style.cursor = 'grabbing'
      }
    })

    const finish = (event: { draggable: DraggableInstance }) => {
      manager.setActive(null)
      const { dragClass } = event.draggable.options
      if (dragClass) event.draggable.element.classList.remove(dragClass)
      if (cursor !== null) {
        document.body.style.cursor = cursor
        cursor = null
      }
    }
    kernel.on('drag:end', finish)
    kernel.on('drag:cancel', finish)
  },

  uninstall() {
    // Restore every element this kernel touched.
    for (const draggable of this.api?.getAll().values() ?? []) draggable.destroy()
  },
}
