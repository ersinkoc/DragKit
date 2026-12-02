/**
 * Svelte Sortable Store
 *
 * `createSortableStore` holds the order of a list; `sortableItem` makes each
 * element draggable and a drop target. Dropping one item on another item of the
 * same store moves it to that item's index.
 */

import { get, writable } from './svelte-store'
import { getDragKitStore, whenKernel } from './store'
import { arrayMove } from '../../utils/array'
import type {
  SortableStore,
  SortableState,
  SortableStoreOptions,
  SortableItemOptions,
  ActionReturn,
} from './types'
import type { DraggableInstance, DroppableInstance } from '../../types'

export function createSortableStore(options: SortableStoreOptions): SortableStore {
  const unsubscribers: (() => void)[] = []

  const initialState: SortableState = {
    items: [...options.items],
    activeId: null,
    overIndex: null,
    isDragging: false,
  }

  const state = writable<SortableState>(initialState)
  const { subscribe, update } = state
  const idle = (current: SortableState): SortableState => ({
    ...current,
    activeId: null,
    overIndex: null,
    isDragging: false,
  })

  const cancel = whenKernel(getDragKitStore(), (kernel) => {
    unsubscribers.push(
      kernel.on('drag:start', (event) => {
        const id = event.draggable.getId()
        if (get(state).items.includes(id))
          update((current) => ({ ...current, activeId: id, isDragging: true }))
      }),
      kernel.on('drag:over', (event) => {
        const current = get(state)
        if (current.activeId === null) return
        const index = event.droppable ? current.items.indexOf(event.droppable.getId()) : -1
        update((value) => ({ ...value, overIndex: index === -1 ? null : index }))
      }),
      kernel.on('drag:end', (event) => {
        const current = get(state)
        const from = current.items.indexOf(event.draggable.getId())
        const to = event.droppable ? current.items.indexOf(event.droppable.getId()) : -1
        if (current.activeId === null || from === -1 || to === -1 || from === to) {
          update(idle)
          return
        }
        update((value) => idle({ ...value, items: arrayMove(value.items, from, to) }))
      }),
      kernel.on('drag:cancel', () => update(idle))
    )
  })

  const store: SortableStore = {
    subscribe,

    setItems(items: string[]) {
      update((current: SortableState) => ({ ...current, items: [...items] }))
    },

    moveItem(fromIndex: number, toIndex: number) {
      update((current: SortableState) => ({
        ...current,
        items: arrayMove(current.items, fromIndex, toIndex),
      }))
    },

    addItem(id: string, index?: number) {
      update((current: SortableState) => {
        const newItems = [...current.items]
        if (index !== undefined) {
          newItems.splice(index, 0, id)
        } else {
          newItems.push(id)
        }
        return { ...current, items: newItems }
      })
    },

    removeItem(id: string) {
      update((current: SortableState) => ({
        ...current,
        items: current.items.filter((item: string) => item !== id),
      }))
    },

    destroy() {
      cancel()
      unsubscribers.forEach((unsub) => unsub())
      unsubscribers.length = 0
    },
  }

  return store
}

export function sortableItem(node: HTMLElement, options: SortableItemOptions): ActionReturn {
  let draggable: DraggableInstance | null = null
  let droppable: DroppableInstance | null = null
  let cancel = () => {}
  const dragKitStore = getDragKitStore()

  const register = () => {
    cancel = whenKernel(dragKitStore, (kernel) => {
      try {
        draggable = kernel.draggable(node, {
          id: options.id,
          data: { sortable: true },
          disabled: options.disabled,
        })
        droppable = kernel.droppable(node, {
          id: options.id,
          data: { sortable: true },
          disabled: options.disabled,
        })
        node.setAttribute('data-sortable-id', options.id)
      } catch (e) {
        console.warn('Failed to register sortable item:', e)
        unregister()
      }
    })
  }

  const unregister = () => {
    cancel()
    draggable?.destroy()
    droppable?.destroy()
    draggable = null
    droppable = null
    node.removeAttribute('data-sortable-id')
  }

  register()

  return {
    update(newOptions: SortableItemOptions) {
      if (newOptions.id !== options.id) {
        unregister()
        options = newOptions
        register()
      } else {
        if (newOptions.disabled !== options.disabled) {
          for (const instance of [draggable, droppable]) {
            if (newOptions.disabled) instance?.disable()
            else instance?.enable()
          }
        }
        options = newOptions
      }
    },
    destroy() {
      unregister()
    },
  }
}
