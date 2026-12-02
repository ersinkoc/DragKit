/**
 * Vue Plugin for DragKit
 */

import { inject, provide, shallowRef, type App, type InjectionKey, type Ref } from 'vue'
import { createDragKit } from '../../kernel'
import type { Kernel } from '../../types'
import type { DragKitPluginOptions } from './types'

export const DragKitKey: InjectionKey<Ref<Kernel | null>> = Symbol('DragKit')

let globalKernel: Kernel | null = null
/** Shared ref handed out when no app-level kernel was provided. */
const globalKernelRef = shallowRef<Kernel | null>(null)

/**
 * Install with `app.use(createDragKitPlugin(options))`. The kernel is created
 * asynchronously; composables receive a ref that fills in once it is ready, so
 * mounting right after `app.use` works. The kernel is destroyed on `app.unmount()`.
 */
export function createDragKitPlugin(options: DragKitPluginOptions = {}) {
  return {
    install: (app: App): Promise<void> => {
      const kernelRef = shallowRef<Kernel | null>(null)
      app.provide(DragKitKey, kernelRef)
      let unmounted = false

      const cleanup = () => {
        unmounted = true
        const kernel = kernelRef.value
        kernelRef.value = null
        if (kernel) {
          if (globalKernel === kernel) {
            globalKernel = null
            globalKernelRef.value = null
          }
          void kernel.destroy()
        }
      }
      // Vue 3.5+ has app.onUnmount; older versions get a wrapped unmount.
      const hooks = app as App & { onUnmount?: (fn: () => void) => void }
      if (typeof hooks.onUnmount === 'function') {
        hooks.onUnmount(cleanup)
      } else if (typeof app.unmount === 'function') {
        const unmount = app.unmount.bind(app)
        app.unmount = () => {
          unmount()
          cleanup()
        }
      }

      return createDragKit(options).then((kernel) => {
        if (unmounted) {
          void kernel.destroy()
          return
        }
        kernelRef.value = kernel
        globalKernel = kernel
        globalKernelRef.value = kernel
        // Make kernel available globally
        app.config.globalProperties.$dragkit = kernel
      })
    },
  }
}

export function provideDragKit(kernel: Kernel): void {
  const kernelRef = shallowRef<Kernel | null>(kernel)
  provide(DragKitKey, kernelRef)
}

export function injectDragKit(): Ref<Kernel | null> {
  const kernel = inject(DragKitKey, null)

  if (!kernel) {
    // Fall back to the most recently installed plugin's kernel.
    if (!globalKernelRef.value) {
      console.warn('DragKit not provided. Make sure to use createDragKitPlugin or provideDragKit.')
    }
    return globalKernelRef
  }

  return kernel
}

export function getKernel(): Kernel | null {
  return globalKernel
}
