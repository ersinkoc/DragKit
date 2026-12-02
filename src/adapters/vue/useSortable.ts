/**
 * Vue useSortable Hook
 *
 * Registers the element as both a draggable and a droppable with the same id,
 * so dropping one sortable item on another reports the target in `drag:end`
 * (`event.droppable.id`). Reorder your array there, e.g. with `arrayMove`.
 */

import { ref, computed, watch, type Ref } from 'vue'
import { injectDragKit } from './plugin'
import { bindToKernel } from './binding'
import type { UseSortableOptions, UseSortableReturn } from './types'
import type { DraggableInstance, DroppableInstance, Transform } from '../../types'

export function useSortable(options: UseSortableOptions): UseSortableReturn {
  const kernelRef = injectDragKit()
  const node: Ref<HTMLElement | null> = ref(null)
  const handleNode: Ref<HTMLElement | null> = ref(null)
  const isDragging = ref(false)
  const isSorting = ref(false)
  const isDisabled = ref(options.disabled ?? false)
  const transform: Ref<Transform | null> = ref(null)
  const index = ref(-1)
  const transition: Ref<string | undefined> = ref(undefined)
  let settle: ReturnType<typeof setTimeout> | null = null

  const setNodeRef = (el: HTMLElement | null) => {
    node.value = el
  }

  const setHandleRef = (el: HTMLElement | null) => {
    handleNode.value = el
  }

  const attributes = computed(() => ({
    'data-draggable-id': options.id,
    'data-sortable-id': options.id,
    'aria-grabbed': isDragging.value ? 'true' : 'false',
    tabindex: '0',
    role: 'listitem',
  }))

  const listeners = computed(() => ({
    // Listeners are handled by the kernel
  }))

  const updateIndex = () => {
    if (!node.value) return
    const parent = node.value.parentElement
    if (!parent) return

    const siblings = Array.from(parent.querySelectorAll('[data-sortable-id]'))
    index.value = siblings.indexOf(node.value)
  }

  const stopSettle = () => {
    if (settle !== null) clearTimeout(settle)
    settle = null
  }

  const finish = () => {
    isDragging.value = false
    transform.value = null
    // Apply transition for smooth animation
    transition.value = 'transform 200ms ease'
    stopSettle()
    settle = setTimeout(() => {
      settle = null
      transition.value = undefined
      isSorting.value = false
      updateIndex()
    }, 200)
  }

  const instance = bindToKernel<{
    element: HTMLElement
    draggable: DraggableInstance
    droppable: DroppableInstance
    destroy(): void
  }>(
    kernelRef,
    node,
    (kernel, element) => {
      const data = { ...options.data, sortable: true }
      const draggable = kernel.draggable(element, {
        id: options.id,
        data,
        disabled: options.disabled,
        handle: handleNode.value ?? undefined,
      })
      let droppable: DroppableInstance
      try {
        droppable = kernel.droppable(element, { id: options.id, data, disabled: options.disabled })
      } catch (error) {
        draggable.destroy()
        throw error
      }
      updateIndex()
      return {
        element,
        draggable,
        droppable,
        destroy() {
          draggable.destroy()
          droppable.destroy()
        },
      }
    },
    (kernel) => [
      kernel.on('drag:start', (event) => {
        if (event.draggable.getId() === options.id) {
          stopSettle()
          isDragging.value = true
          isSorting.value = true
        }
      }),
      kernel.on('drag:move', (event) => {
        if (event.draggable.getId() === options.id) transform.value = event.draggable.getTransform()
      }),
      kernel.on('drag:end', (event) => {
        if (event.draggable.getId() === options.id) finish()
      }),
      kernel.on('drag:cancel', (event) => {
        if (event.draggable.getId() === options.id) finish()
      }),
      kernel.on('sort:end', updateIndex),
      stopSettle,
    ]
  )

  // Watch for disabled changes
  watch(
    () => options.disabled,
    (newDisabled: boolean | undefined) => {
      isDisabled.value = newDisabled ?? false
      const current = instance.value
      if (!current) return
      if (newDisabled) {
        current.draggable.disable()
        current.droppable.disable()
      } else {
        current.draggable.enable()
        current.droppable.enable()
      }
    }
  )

  return {
    setNodeRef,
    setHandleRef,
    attributes,
    listeners,
    isDragging,
    isDisabled,
    transform,
    node,
    index,
    isSorting,
    transition,
  }
}
