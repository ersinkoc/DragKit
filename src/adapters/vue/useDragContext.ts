/**
 * Vue useDragContext Hook
 */

import { ref, shallowRef, onBeforeUnmount, watch, type Ref } from 'vue'
import { injectDragKit } from './plugin'
import type { DragContextState } from './types'
import type { DraggableInstance, DroppableInstance, Kernel } from '../../types'

export function useDragContext(): DragContextState {
  const kernelRef = injectDragKit()
  const isDragging = ref(false)
  const activeDraggable: Ref<DraggableInstance | null> = shallowRef(null)
  const activeDroppable: Ref<DroppableInstance | null> = shallowRef(null)
  const draggables: Ref<Map<string, DraggableInstance>> = shallowRef(new Map())
  const droppables: Ref<Map<string, DroppableInstance>> = shallowRef(new Map())

  const updateState = (kernel: Kernel) => {
    isDragging.value = kernel.isDragging()
    activeDraggable.value = kernel.getActiveDraggable()
    activeDroppable.value = kernel.getActiveDroppable()
    draggables.value = kernel.getDraggables()
    droppables.value = kernel.getDroppables()
  }

  let unsubscribers: Array<() => void> = []
  const stop = watch(
    kernelRef,
    (kernel) => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
      unsubscribers = []
      if (!kernel) return
      updateState(kernel)
      unsubscribers = [
        kernel.on('drag:start', () => updateState(kernel)),
        kernel.on('drag:over', (event) => {
          activeDroppable.value = event.droppable
        }),
        kernel.on('drag:end', () => updateState(kernel)),
        kernel.on('drag:cancel', () => updateState(kernel)),
      ]
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    stop()
    unsubscribers.forEach((unsubscribe) => unsubscribe())
    unsubscribers = []
  })

  return {
    kernel: kernelRef,
    isDragging,
    activeDraggable,
    activeDroppable,
    draggables,
    droppables,
  }
}
