/**
 * Keeps a kernel registration in sync with a Vue element ref and the
 * (possibly not yet available) kernel, and owns the kernel event subscriptions.
 */

import { onBeforeUnmount, watch, type Ref } from 'vue'
import type { Kernel } from '../../types'

interface Registration {
  element: HTMLElement
  destroy(): void
}

export function bindToKernel<R extends Registration>(
  kernelRef: Ref<Kernel | null>,
  node: Ref<HTMLElement | null>,
  register: (kernel: Kernel, element: HTMLElement) => R | null,
  subscribe: (kernel: Kernel) => Array<() => void>
): { value: R | null } {
  const holder: { value: R | null } = { value: null }
  let registeredWith: Kernel | null = null
  let unsubscribers: Array<() => void> = []

  const release = () => {
    holder.value?.destroy()
    holder.value = null
    registeredWith = null
  }

  const sync = () => {
    const kernel = kernelRef.value
    const element = node.value
    if (holder.value && (holder.value.element !== element || registeredWith !== kernel)) release()
    if (!holder.value && kernel && element) {
      try {
        holder.value = register(kernel, element)
      } catch (error) {
        // e.g. a duplicate id: report it instead of failing silently
        console.warn('[dragkit] registration failed:', error)
      }
      registeredWith = holder.value ? kernel : null
    }
  }

  const stopKernel = watch(
    kernelRef,
    (kernel) => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
      unsubscribers = kernel ? subscribe(kernel) : []
      sync()
    },
    { immediate: true }
  )
  const stopNode = watch(node, sync, { flush: 'post' })

  onBeforeUnmount(() => {
    stopKernel()
    stopNode()
    unsubscribers.forEach((unsubscribe) => unsubscribe())
    unsubscribers = []
    release()
  })

  return holder
}
