/**
 * Svelte DragKit Store
 */

import { writable } from './svelte-store'
import { createDragKit as createKernel } from '../../kernel'
import type { Kernel } from '../../types'
import type { DragKitStore, DragKitState, DragKitStoreOptions } from './types'

/**
 * The kernel's `destroy()` returns a promise (typed `void` on `Kernel`) that
 * rejects when a plugin's uninstall fails. Nothing awaits it here
 * (unmount/destroy return void), so report the failure instead of leaving an
 * unhandled rejection.
 */
function destroyKernel(kernel: Kernel): void {
  Promise.resolve(kernel.destroy() as unknown).catch((error: unknown) => {
    console.error('[dragkit] destroy failed:', error)
  })
}

let globalStore: DragKitStore | null = null

const idle: DragKitState = {
  isDragging: false,
  activeId: null,
  activeDraggable: null,
  activeDroppable: null,
  overDroppableId: null,
}

/**
 * Create the kernel for the actions in this app. The kernel is created
 * asynchronously; `draggable`, `droppable` and `sortableItem` used before it is
 * ready register as soon as `store.ready` resolves.
 */
export function createDragKitStore(options: DragKitStoreOptions = {}): DragKitStore {
  let kernel: Kernel | null = null
  let destroyed = false
  const unsubscribers: (() => void)[] = []

  const { subscribe, set, update } = writable<DragKitState>({ ...idle })

  const setupEventListeners = (k: Kernel) => {
    unsubscribers.push(
      k.on('drag:start', (event) => {
        update((state: DragKitState) => ({
          ...state,
          isDragging: true,
          activeId: event.draggable.getId(),
          activeDraggable: event.draggable,
        }))
      }),
      // The sensors report the hovered zone, honouring `accept` and nesting.
      k.on('drag:over', (event) => {
        update((state: DragKitState) => ({
          ...state,
          activeDroppable: event.droppable,
          overDroppableId: event.droppable?.getId() ?? null,
        }))
      }),
      k.on('drag:end', () => set({ ...idle })),
      k.on('drag:cancel', () => set({ ...idle }))
    )
  }

  const ready = createKernel(options).then((created) => {
    if (destroyed) {
      destroyKernel(created)
      throw new Error('DragKit store was destroyed before its kernel was ready')
    }
    kernel = created
    setupEventListeners(created)
    return created
  })
  // Callers that never await `ready` should not see an unhandled rejection.
  ready.catch(() => {})

  const store: DragKitStore = {
    subscribe,
    ready,
    getKernel: () => kernel,
    destroy: () => {
      destroyed = true
      unsubscribers.forEach((unsub) => unsub())
      unsubscribers.length = 0
      if (kernel) destroyKernel(kernel)
      kernel = null
      if (globalStore === store) globalStore = null
    },
  }

  globalStore = store
  return store
}

export function getDragKitStore(): DragKitStore | null {
  return globalStore
}

/**
 * Run `register` with the kernel now, or once the store's kernel is ready.
 * Returns a function that cancels a pending registration.
 */
export function whenKernel(
  store: DragKitStore | null,
  register: (kernel: Kernel) => void
): () => void {
  if (!store) {
    console.warn('DragKit store not initialized. Call createDragKitStore first.')
    return () => {}
  }
  const kernel = store.getKernel()
  if (kernel) {
    register(kernel)
    return () => {}
  }
  let cancelled = false
  store.ready.then(
    (ready) => {
      if (!cancelled && store.getKernel() === ready) register(ready)
    },
    () => {}
  )
  return () => {
    cancelled = true
  }
}
