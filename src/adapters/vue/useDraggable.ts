/**
 * Vue useDraggable Hook
 */

import { ref, computed, watch, type Ref } from 'vue'
import { injectDragKit } from './plugin'
import { bindToKernel } from './binding'
import type { UseDraggableOptions, UseDraggableReturn } from './types'
import type { Transform } from '../../types'

export function useDraggable(options: UseDraggableOptions): UseDraggableReturn {
  const kernelRef = injectDragKit()
  const node: Ref<HTMLElement | null> = ref(null)
  const handleNode: Ref<HTMLElement | null> = ref(null)
  const isDragging = ref(false)
  const isDisabled = ref(options.disabled ?? false)
  const transform: Ref<Transform | null> = ref(null)

  const setNodeRef = (el: HTMLElement | null) => {
    node.value = el
  }

  const setHandleRef = (el: HTMLElement | null) => {
    handleNode.value = el
  }

  const attributes = computed(() => ({
    'data-draggable-id': options.id,
    'aria-grabbed': isDragging.value ? 'true' : 'false',
    tabindex: '0',
    role: 'button',
  }))

  const listeners = computed(() => ({
    // Listeners are handled by the kernel via pointer events
  }))

  const reset = () => {
    isDragging.value = false
    transform.value = null
  }

  const instance = bindToKernel(
    kernelRef,
    node,
    (kernel, element) =>
      kernel.draggable(element, {
        id: options.id,
        data: options.data,
        disabled: options.disabled,
        handle: handleNode.value ?? undefined,
      }),
    (kernel) => [
      kernel.on('drag:start', (event) => {
        if (event.draggable.getId() === options.id) isDragging.value = true
      }),
      kernel.on('drag:move', (event) => {
        if (event.draggable.getId() === options.id) transform.value = event.draggable.getTransform()
      }),
      kernel.on('drag:end', (event) => {
        if (event.draggable.getId() === options.id) reset()
      }),
      kernel.on('drag:cancel', (event) => {
        if (event.draggable.getId() === options.id) reset()
      }),
    ]
  )

  // Watch for disabled changes
  watch(
    () => options.disabled,
    (newDisabled: boolean | undefined) => {
      isDisabled.value = newDisabled ?? false
      if (newDisabled) instance.value?.disable()
      else instance.value?.enable()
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
  }
}
