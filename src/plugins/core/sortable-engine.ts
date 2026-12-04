/**
 * Sortable Engine Plugin
 * List and grid sorting logic
 *
 * Every item is an element inside the container with a `data-item-id`
 * attribute that matches an entry of `items`. The engine registers those
 * elements as draggables, shows where the dragged item would land by
 * translating its neighbours, and on drop updates `items`, moves the element
 * in the DOM and reports the new order.
 */

import type {
  Plugin,
  Kernel,
  Position,
  DraggableInstance,
  SortableOptions,
  SortableInstance,
  SortableGridOptions,
  SortableGridInstance,
  SortableGroup,
  Unsubscribe,
} from '../../types'
import { getCenter, getDistance, pointInside, slotOf } from '../../utils/geometry'
import { callUser } from '../../utils/callback'

interface SortableEngineAPI {
  createSortable(container: HTMLElement, options: SortableOptions): SortableInstance
  createSortableGrid(container: HTMLElement, options: SortableGridOptions): SortableGridInstance
  get(id: string): SortableInstance | undefined
  getAll(): Map<string, SortableInstance>
}

const ITEM_ATTRIBUTE = 'data-item-id'

/** Where the content of a list container is: its box minus its scroll offset. */
function contentOrigin(container: HTMLElement): Position {
  const rect = container.getBoundingClientRect()
  return { x: rect.left - container.scrollLeft, y: rect.top - container.scrollTop }
}

/**
 * A slot measured during a drag, with the content origin of the list that
 * holds it, so the slot follows the list when the page or the list scrolls.
 */
interface Slot {
  rect: DOMRect
  container: HTMLElement | null
  origin: Position
}

function translate(element: HTMLElement, offset: Position | null): void {
  element.style.transform = offset ? `translate3d(${offset.x}px, ${offset.y}px, 0)` : ''
}

function groupOf(options: SortableOptions): SortableGroup | null {
  const { group } = options
  if (!group) return null
  return typeof group === 'string' ? { name: group } : group
}

class SortableInstanceImpl implements SortableInstance {
  /** Draggables this sortable registered (items the user registered stay theirs). */
  readonly owned = new Map<string, DraggableInstance>()
  onDestroy: (() => void) | null = null

  constructor(
    public id: string,
    public container: HTMLElement,
    public options: SortableOptions,
    private kernel: Kernel
  ) {
    container.setAttribute('data-sortable-id', id)
    this.options.items = [...options.items]
    this.sync()
  }

  get isGrid(): boolean {
    return 'columns' in this.options
  }

  getItems(): string[] {
    return [...this.options.items]
  }

  /** The element of an item, matched by attribute value (ids need no CSS escaping). */
  getItemElement(id: string): HTMLElement | undefined {
    for (const element of this.container.querySelectorAll<HTMLElement>(`[${ITEM_ATTRIBUTE}]`)) {
      if (element.getAttribute(ITEM_ATTRIBUTE) === id && this.ownerOf(element) === this)
        return element
    }
    return undefined
  }

  getItemElements(): HTMLElement[] {
    return this.options.items
      .map((id) => this.getItemElement(id))
      .filter((element): element is HTMLElement => element !== undefined)
  }

  /** The sortable an item element belongs to: its nearest sortable container. */
  private ownerOf(element: HTMLElement): SortableInstanceImpl | null {
    const container = element.parentElement?.closest('[data-sortable-id]')
    return container === this.container ? this : null
  }

  isDragging(): boolean {
    const active = this.kernel.getActiveDraggable()
    return active !== null && this.options.items.includes(active.id)
  }

  setItems(items: string[]): void {
    this.options.items = [...items]
    this.sync()
  }

  addItem(id: string, index?: number): void {
    if (index !== undefined) {
      this.options.items.splice(index, 0, id)
    } else {
      this.options.items.push(id)
    }
    this.sync()
  }

  removeItem(id: string): void {
    const index = this.options.items.indexOf(id)
    if (index !== -1) {
      this.options.items.splice(index, 1)
    }
    this.sync()
  }

  moveItem(fromIndex: number, toIndex: number): void {
    const [item] = this.options.items.splice(fromIndex, 1)
    if (item !== undefined) {
      this.options.items.splice(toIndex, 0, item)
    }
  }

  enable(): void {
    this.options.disabled = false
    this.owned.forEach((draggable) => draggable.enable())
  }

  disable(): void {
    this.options.disabled = true
    this.owned.forEach((draggable) => draggable.disable())
  }

  /** Register draggables for new items and release the ones that left. */
  sync(): void {
    const items = new Set(this.options.items)
    for (const [id, draggable] of this.owned) {
      const element = items.has(id) ? this.getItemElement(id) : undefined
      if (element !== draggable.element || this.kernel.getDraggable(id) !== draggable) {
        this.owned.delete(id)
        if (this.kernel.getDraggable(id) === draggable) draggable.destroy()
      }
    }
    for (const id of this.options.items) {
      if (this.owned.has(id) || this.kernel.getDraggable(id)) continue
      const element = this.getItemElement(id)
      if (!element) continue
      const draggable = this.kernel.draggable(element, {
        id,
        handle: this.options.handle,
        disabled: this.options.disabled,
        data: { sortable: { containerId: this.id } },
      })
      this.owned.set(id, draggable)
    }
  }

  destroy(): void {
    for (const [id, draggable] of this.owned) {
      if (this.kernel.getDraggable(id) === draggable) draggable.destroy()
    }
    this.owned.clear()
    this.container.removeAttribute('data-sortable-id')
    this.onDestroy?.()
    this.onDestroy = null
  }
}

class SortableGridInstanceImpl extends SortableInstanceImpl implements SortableGridInstance {
  constructor(
    id: string,
    container: HTMLElement,
    public override options: SortableGridOptions,
    kernel: Kernel
  ) {
    super(id, container, options, kernel)
  }

  setColumns(columns: number): void {
    this.options.columns = columns
  }

  getColumns(): number {
    return this.options.columns
  }

  getItemPosition(id: string): { row: number; column: number } | null {
    const index = this.options.items.indexOf(id)
    if (index === -1) return null

    const columns = this.options.columns
    return {
      row: Math.floor(index / columns),
      column: index % columns,
    }
  }
}

/** State of the sort in progress. */
interface Session {
  item: string
  element: HTMLElement
  source: SortableInstanceImpl
  oldIndex: number
  target: SortableInstanceImpl
  newIndex: number
  position: Position | null
  slots: Map<HTMLElement, Slot>
  displaced: Set<HTMLElement>
  originalEvent: PointerEvent | TouchEvent | KeyboardEvent | null
}

class SortableEngine implements SortableEngineAPI {
  private sortables = new Map<string, SortableInstanceImpl>()
  private session: Session | null = null
  private unsubscribers: Unsubscribe[] = []

  constructor(private kernel: Kernel) {
    this.unsubscribers = [
      kernel.on('drag:start', (event) =>
        this.start(event.draggable, event.position, event.originalEvent)
      ),
      kernel.on('drag:move', (event) => this.move(event.position, event.originalEvent)),
      kernel.on('drag:end', (event) => this.end(event.position, event.originalEvent)),
      kernel.on('drag:cancel', () => this.abort()),
    ]
  }

  createSortable(container: HTMLElement, options: SortableOptions): SortableInstance {
    return this.add(
      new SortableInstanceImpl(this.claim(options.id), container, options, this.kernel)
    )
  }

  createSortableGrid(container: HTMLElement, options: SortableGridOptions): SortableGridInstance {
    return this.add(
      new SortableGridInstanceImpl(this.claim(options.id), container, options, this.kernel)
    )
  }

  get(id: string): SortableInstance | undefined {
    return this.sortables.get(id)
  }

  getAll(): Map<string, SortableInstance> {
    return new Map(this.sortables)
  }

  destroy(): void {
    this.abort()
    this.unsubscribers.forEach((unsubscribe) => unsubscribe())
    this.unsubscribers = []
    Array.from(this.sortables.values()).forEach((sortable) => sortable.destroy())
  }

  private claim(id: string): string {
    if (this.sortables.has(id)) throw new Error(`Sortable with id "${id}" already exists`)
    return id
  }

  private add<T extends SortableInstanceImpl>(sortable: T): T {
    sortable.onDestroy = () => {
      if (this.session && (this.session.source === sortable || this.session.target === sortable))
        this.abort()
      if (this.sortables.get(sortable.id) === sortable) this.sortables.delete(sortable.id)
    }
    this.sortables.set(sortable.id, sortable)
    return sortable
  }

  private sortableOf(draggable: DraggableInstance): SortableInstanceImpl | null {
    for (const sortable of this.sortables.values()) {
      if (
        sortable.options.items.includes(draggable.id) &&
        sortable.getItemElement(draggable.id) === draggable.element
      ) {
        return sortable
      }
    }
    return null
  }

  private start(
    draggable: DraggableInstance,
    position: Position,
    originalEvent: Session['originalEvent']
  ): void {
    this.abort()
    const source = this.sortableOf(draggable)
    if (!source || source.options.disabled) return
    const oldIndex = source.options.items.indexOf(draggable.id)
    this.session = {
      item: draggable.id,
      element: draggable.element,
      source,
      oldIndex,
      target: source,
      newIndex: oldIndex,
      position,
      slots: new Map(),
      displaced: new Set(),
      originalEvent,
    }
    const { chosenClass, ghostClass, dragClass } = source.options
    for (const name of [chosenClass, ghostClass, dragClass])
      if (name) draggable.element.classList.add(name)
    const event = {
      type: 'sort:start' as const,
      sortable: source,
      item: draggable.id,
      index: oldIndex,
      timestamp: Date.now(),
      originalEvent,
    }
    this.kernel.emit(event)
    callUser('onSortStart', source.options.onSortStart, event)
  }

  private slot(element: HTMLElement): DOMRect {
    const session = this.session!
    let slot = session.slots.get(element)
    if (!slot) {
      const container = element.parentElement?.closest<HTMLElement>('[data-sortable-id]') ?? null
      slot = {
        rect: slotOf(element),
        container,
        origin: container ? contentOrigin(container) : { x: 0, y: 0 },
      }
      session.slots.set(element, slot)
    }
    if (!slot.container) return slot.rect
    // Slots are measured once per drag (neighbours are mid-transition later);
    // shift them by however far the list content has scrolled since.
    const origin = contentOrigin(slot.container)
    const dx = origin.x - slot.origin.x
    const dy = origin.y - slot.origin.y
    if (dx === 0 && dy === 0) return slot.rect
    return new DOMRect(slot.rect.left + dx, slot.rect.top + dy, slot.rect.width, slot.rect.height)
  }

  /** Items of `sortable` that still have an element, without the dragged item. */
  private others(sortable: SortableInstanceImpl): Array<{ id: string; element: HTMLElement }> {
    const session = this.session!
    const result: Array<{ id: string; element: HTMLElement }> = []
    for (const id of sortable.options.items) {
      if (id === session.item) continue
      const element = sortable.getItemElement(id)
      if (element) result.push({ id, element })
    }
    return result
  }

  private canEnter(target: SortableInstanceImpl): boolean {
    const { source } = this.session!
    if (target === source) return true
    if (target.options.disabled) return false
    const from = groupOf(source.options)
    const to = groupOf(target.options)
    if (!from || !to || from.name !== to.name) return false
    const pull = from.pull ?? true
    if (pull === false || (typeof pull === 'function' && !pull(target, source))) return false
    const put = to.put ?? true
    if (put === false) return false
    if (Array.isArray(put)) return put.includes(from.name)
    if (typeof put === 'function') return put(target)
    return true
  }

  /** The innermost sortable under the pointer that may receive the item. */
  private targetAt(position: Position): SortableInstanceImpl {
    const session = this.session!
    let best: SortableInstanceImpl | null = null
    for (const sortable of this.sortables.values()) {
      const container = sortable.container
      if (!container.isConnected || session.element.contains(container)) continue
      if (!pointInside(position, slotOf(container))) continue
      if (best && !best.container.contains(container)) continue
      if (this.canEnter(sortable)) best = sortable
    }
    return best ?? session.source
  }

  private indexAt(target: SortableInstanceImpl, position: Position): number {
    const others = this.others(target)
    if (target.isGrid) {
      // Every slot, including the dragged item's own, is a possible landing cell.
      const cells = target.options.items
        .map((id) =>
          target === this.session!.source && id === this.session!.item
            ? this.session!.element
            : target.getItemElement(id)
        )
        .filter((element): element is HTMLElement => element !== undefined)
      if (target !== this.session!.source) return this.nearest(cells, position, others.length)
      return this.nearest(cells, position, cells.length - 1)
    }
    const horizontal = target.options.direction === 'horizontal'
    let index = 0
    for (const { element } of others) {
      const center = getCenter(this.slot(element))
      if ((horizontal ? center.x : center.y) < (horizontal ? position.x : position.y)) index++
    }
    return index
  }

  private nearest(cells: HTMLElement[], position: Position, max: number): number {
    let best = 0
    let bestDistance = Infinity
    cells.forEach((element, index) => {
      const distance = getDistance(position, getCenter(this.slot(element)))
      if (distance < bestDistance) {
        best = index
        bestDistance = distance
      }
    })
    if (cells.length === 0) return 0
    // Dropping past the last cell of another grid appends.
    return Math.min(best, max)
  }

  private move(position: Position, originalEvent: Session['originalEvent']): void {
    const session = this.session
    if (!session) return
    session.position = position
    session.originalEvent = originalEvent
    if (!this.alive()) return
    const target = this.targetAt(position)
    const newIndex = this.indexAt(target, position)
    if (target === session.target && newIndex === session.newIndex) return

    const others = this.others(target)
    const related = others[Math.min(newIndex, others.length - 1)]?.element ?? target.container
    const sameList = target === session.source
    const check = target.options.onMove ?? session.source.options.onMove
    if (
      check?.({
        dragged: this.kernel.getDraggable(session.item)!,
        related,
        sortable: target,
        willInsertAfter: sameList ? newIndex > session.oldIndex : newIndex >= others.length,
      }) === false
    )
      return

    const oldIndex = session.newIndex
    session.target = target
    session.newIndex = newIndex
    this.preview()
    const event = {
      type: 'sort:move' as const,
      sortable: target,
      item: session.item,
      oldIndex,
      newIndex,
      timestamp: Date.now(),
      originalEvent,
    }
    this.kernel.emit(event)
    callUser('onSortMove', target.options.onSortMove, event)
  }

  /** The dragged item must still be part of its list and the document. */
  private alive(): boolean {
    const session = this.session!
    return session.element.isConnected && session.source.options.items.includes(session.item)
  }

  /** Translate neighbours to show where the dragged item would land. */
  private preview(): void {
    const session = this.session!
    const offsets = new Map<HTMLElement, Position>()
    const { target, source } = session
    const options = target.options
    const animation = options.animation ?? this.kernel.getOptions?.().animation ?? false
    const activeSlot = this.slot(session.element)

    if (target.isGrid) {
      const cells = target.options.items
        .map((id) =>
          target === source && id === session.item ? session.element : target.getItemElement(id)
        )
        .filter((element): element is HTMLElement => element !== undefined)
      const from = target === source ? cells.indexOf(session.element) : cells.length
      const to = session.newIndex
      cells.forEach((element, index) => {
        if (element === session.element) return
        const shift =
          from < to && index > from && index <= to
            ? -1
            : to < from && index >= to && index < from
              ? 1
              : 0
        const destination = cells[index + shift]
        if (!shift || !destination) return
        const a = this.slot(element)
        const b = this.slot(destination)
        offsets.set(element, { x: b.left - a.left, y: b.top - a.top })
      })
    } else {
      const horizontal = options.direction === 'horizontal'
      const others = this.others(target)
      const extent = horizontal ? activeSlot.width : activeSlot.height
      const gapAfter = (list: Array<{ element: HTMLElement }>) => {
        if (list.length < 2) return 0
        const a = this.slot(list[0]!.element)
        const b = this.slot(list[1]!.element)
        return Math.max(0, horizontal ? b.left - a.right : b.top - a.bottom)
      }
      const step = (gap: number) => extent + gap
      if (target === source) {
        const all = source.getItemElements().map((element) => ({ element }))
        const size = step(gapAfter(all))
        others.forEach(({ element }, index) => {
          // `index` is the position among the other items; items between the
          // old and new index move one step toward the old slot.
          const shift =
            session.oldIndex < session.newIndex
              ? index >= session.oldIndex && index < session.newIndex
                ? -1
                : 0
              : index >= session.newIndex && index < session.oldIndex
                ? 1
                : 0
          if (shift)
            offsets.set(element, horizontal ? { x: shift * size, y: 0 } : { x: 0, y: shift * size })
        })
      } else {
        const size = step(gapAfter(others))
        others.forEach(({ element }, index) => {
          if (index >= session.newIndex)
            offsets.set(element, horizontal ? { x: size, y: 0 } : { x: 0, y: size })
        })
      }
    }

    const transition = animation ? `transform ${animation.duration}ms ${animation.easing}` : ''
    for (const element of session.displaced) {
      if (!offsets.has(element)) translate(element, null)
    }
    for (const [element, offset] of offsets) {
      element.style.transition = transition
      translate(element, offset)
    }
    for (const element of session.displaced) {
      if (!offsets.has(element)) element.style.transition = ''
    }
    session.displaced = new Set(offsets.keys())
  }

  private clear(): void {
    const session = this.session
    if (!session) return
    for (const element of session.displaced) {
      element.style.transition = ''
      translate(element, null)
    }
    const { chosenClass, ghostClass, dragClass } = session.source.options
    for (const name of [chosenClass, ghostClass, dragClass])
      if (name) session.element.classList.remove(name)
    this.session = null
  }

  private abort(): void {
    this.clear()
  }

  private end(position: Position | undefined, originalEvent: Session['originalEvent']): void {
    const session = this.session
    if (!session) return
    if (position) session.position = position
    // Re-evaluate at the release point: items may have been added or removed mid-drag.
    if (this.alive() && session.position) this.move(session.position, originalEvent)
    const { item, element, source, target } = session
    let { newIndex } = session
    this.clear()
    if (!element.isConnected || !source.options.items.includes(item)) return

    const timestamp = Date.now()
    const oldIndex = source.options.items.indexOf(item)
    const destination = target.options.items.filter((id) => id !== item)
    newIndex = Math.max(0, Math.min(newIndex, destination.length))
    destination.splice(newIndex, 0, item)

    // Moving a node blurs it; give focus back so keyboard users keep their place.
    const focused =
      document.activeElement instanceof HTMLElement && element.contains(document.activeElement)
        ? document.activeElement
        : null
    // Place the element before the element of the next item (or after the previous one).
    const next = destination
      .slice(newIndex + 1)
      .map((id) => target.getItemElement(id))
      .find(Boolean)
    const previous = destination
      .slice(0, newIndex)
      .reverse()
      .map((id) => target.getItemElement(id))
      .find(Boolean)
    if (next) next.before(element)
    else if (previous) previous.after(element)
    else target.container.appendChild(element)
    if (focused && document.activeElement !== focused) focused.focus({ preventScroll: true })

    if (target === source) {
      source.options.items = destination
    } else {
      source.options.items = source.options.items.filter((id) => id !== item)
      target.options.items = destination
      // The draggable now belongs to the destination list.
      const draggable = source.owned.get(item)
      if (draggable) {
        source.owned.delete(item)
        target.owned.set(item, draggable)
        draggable.options.handle = target.options.handle
        draggable.options.data = { sortable: { containerId: target.id } }
      }
      const removed = {
        type: 'sort:remove' as const,
        sortable: source,
        item,
        index: oldIndex,
        to: target,
        timestamp,
        originalEvent,
      }
      this.kernel.emit(removed)
      callUser('onRemove', source.options.onRemove, removed)
      const added = {
        type: 'sort:add' as const,
        sortable: target,
        item,
        index: newIndex,
        from: source,
        timestamp,
        originalEvent,
      }
      this.kernel.emit(added)
      callUser('onAdd', target.options.onAdd, added)
    }

    const sortEnd = {
      type: 'sort:end' as const,
      sortable: source,
      item,
      oldIndex,
      newIndex,
      items: [...source.options.items],
      to: target,
      timestamp,
      originalEvent,
    }
    this.kernel.emit(sortEnd)
    callUser('onSortEnd', source.options.onSortEnd, sortEnd)
  }
}

export const sortableEnginePlugin: Plugin & { api?: SortableEngineAPI } = {
  name: 'sortable-engine',
  version: '1.0.0',
  type: 'core',

  install(kernel: Kernel) {
    this.api = new SortableEngine(kernel) as never
  },

  uninstall() {
    ;(this.api as SortableEngine | undefined)?.destroy()
  },
}
