/**
 * Vue useDroppable Hook
 */

import { ref, shallowRef, watch, type Ref } from 'vue'
import { injectDragKit } from './plugin'
import { bindToKernel } from './binding'
import type { UseDroppableOptions, UseDroppableReturn } from './types'
import type { DraggableInstance } from '../../types'

export function useDroppable(options: UseDroppableOptions): UseDroppableReturn {
  const kernelRef = injectDragKit()
  const node: Ref<HTMLElement | null> = ref(null)
  const isOver = ref(false)
  const canDrop = ref(false)
  const active: Ref<DraggableInstance | null> = shallowRef(null)

  const setNodeRef = (el: HTMLElement | null) => {
    node.value = el
  }

  const reset = () => {
    active.value = null
    isOver.value = false
    canDrop.value = false
  }

  const instance = bindToKernel(
    kernelRef,
    node,
    (kernel, element) =>
      kernel.droppable(element, {
        id: options.id,
        accept: options.accept,
        disabled: options.disabled,
        data: options.data,
      }),
    (kernel) => [
      kernel.on('drag:start', (event) => {
        active.value = event.draggable
        canDrop.value = instance.value?.canAccept(event.draggable) ?? false
      }),
      // The sensors report the hovered zone; reuse it instead of re-running collision.
      kernel.on('drag:over', (event) => {
        isOver.value = event.droppable?.getId() === options.id
      }),
      kernel.on('drag:end', reset),
      kernel.on('drag:cancel', reset),
    ]
  )

  // Watch for disabled changes
  watch(
    () => options.disabled,
    (newDisabled: boolean | undefined) => {
      if (newDisabled) instance.value?.disable()
      else instance.value?.enable()
    }
  )

  return {
    setNodeRef,
    isOver,
    canDrop,
    active,
    node,
  }
}
