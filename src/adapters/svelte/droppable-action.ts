/**
 * Svelte Droppable Action
 */

import { getDragKitStore, whenKernel } from './store'
import type { DroppableActionOptions, ActionReturn } from './types'
import type { DroppableInstance } from '../../types'

export function droppable(node: HTMLElement, options: DroppableActionOptions): ActionReturn {
  let instance: DroppableInstance | null = null
  let cancel = () => {}
  const store = getDragKitStore()

  const register = () => {
    cancel = whenKernel(store, (kernel) => {
      try {
        instance = kernel.droppable(node, {
          id: options.id,
          accept: options.accept,
          disabled: options.disabled,
          data: options.data,
        })
      } catch (e) {
        // Already registered or error
        console.warn('Failed to register droppable:', e)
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
    update(newOptions: DroppableActionOptions) {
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
        if (instance)
          Object.assign(instance.options, { accept: newOptions.accept, data: newOptions.data })
        options = newOptions
      }
    },
    destroy() {
      unregister()
    },
  }
}
