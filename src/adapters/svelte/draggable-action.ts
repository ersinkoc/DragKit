/**
 * Svelte Draggable Action
 */

import { getDragKitStore, whenKernel } from './store'
import type { DraggableActionOptions, ActionReturn } from './types'
import type { DraggableInstance } from '../../types'

export function draggable(node: HTMLElement, options: DraggableActionOptions): ActionReturn {
  let instance: DraggableInstance | null = null
  let cancel = () => {}
  const store = getDragKitStore()

  const register = () => {
    cancel = whenKernel(store, (kernel) => {
      try {
        const handleElement = options.handle
          ? (node.querySelector<HTMLElement>(options.handle) ?? undefined)
          : undefined

        instance = kernel.draggable(node, {
          id: options.id,
          data: options.data,
          disabled: options.disabled,
          handle: handleElement,
        })
      } catch (e) {
        // Already registered or error
        console.warn('Failed to register draggable:', e)
      }
    })
  }

  const unregister = () => {
    cancel()
    if (instance) {
      instance.destroy()
      instance = null
    }
  }

  // Register on mount
  register()

  return {
    update(newOptions: DraggableActionOptions) {
      // If id changed, re-register
      if (newOptions.id !== options.id) {
        unregister()
        options = newOptions
        register()
      } else {
        // Update disabled state
        if (instance && newOptions.disabled !== options.disabled) {
          if (newOptions.disabled) {
            instance.disable()
          } else {
            instance.enable()
          }
        }
        if (instance) instance.options.data = newOptions.data
        options = newOptions
      }
    },
    destroy() {
      unregister()
    },
  }
}
