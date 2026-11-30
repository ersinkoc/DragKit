/**
 * useDroppable Hook
 * Makes an element a drop target
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useMemo } from 'react'
import { useDragKitContext } from './context'
import type {
  DroppableInstance,
  DroppableOptions,
  DraggableInstance,
  DragData
} from '../../types'

export interface UseDroppableOptions {
  /** Unique identifier for this droppable */
  id: string

  /** Data to attach to this droppable */
  data?: DragData

  /** Whether this droppable is disabled */
  disabled?: boolean

  /** Types or function to determine what draggables can be dropped here */
  accept?: string | string[] | ((draggable: DraggableInstance) => boolean)
}

export interface UseDroppableReturn {
  /** Ref to attach to the droppable element */
  setNodeRef: (node: HTMLElement | null) => void

  /** Whether a draggable is currently over this droppable */
  isOver: boolean

  /** Whether this droppable is currently active (can accept the current draggable) */
  isActive: boolean

  /** Attributes to spread on the droppable element */
  attributes: {
    'data-droppable-id': string
    'data-droppable-disabled': boolean
    'aria-dropeffect': string
  }
}

const emptyData: DragData = {}

export function useDroppable(options: UseDroppableOptions): UseDroppableReturn {
  const { id, data = emptyData, disabled = false, accept } = options

  const { kernel, activeDroppableId } = useDragKitContext()
  const nodeRef = useRef<HTMLElement | null>(null)
  const instanceRef = useRef<DroppableInstance | null>(null)
  // Inline `data`/`accept` objects change every render; keep the registration and
  // update its options in place instead of re-registering the zone.
  const inputs = useRef({ data, accept, disabled })
  const registration = useRef<DroppableOptions | null>(null)
  useLayoutEffect(() => {
    inputs.current = { data, accept, disabled }
    if (registration.current) Object.assign(registration.current, { data, accept })
  }, [data, accept, disabled])

  const [isOver, setIsOver] = useState(false)
  const [isActive, setIsActive] = useState(false)

  // Track if this specific droppable is active
  const isCurrentlyOver = activeDroppableId === id

  useEffect(() => {
    setIsOver(isCurrentlyOver)
  }, [isCurrentlyOver])

  // Set node ref and register with kernel
  const setNodeRef = useCallback(
    (node: HTMLElement | null) => {
      registration.current = null
      // Cleanup previous instance
      if (instanceRef.current) {
        instanceRef.current.destroy()
        instanceRef.current = null
      }

      nodeRef.current = node

      // Register new instance
      if (node && kernel) {
        const droppableOptions: DroppableOptions = {
          id,
          ...inputs.current,
          onDragEnter: () => {
            setIsOver(true)
            setIsActive(true)
          },
          onDragOver: () => {
            setIsOver(true)
          },
          onDragLeave: () => {
            setIsOver(false)
            setIsActive(false)
          },
          onDrop: () => {
            setIsOver(false)
            setIsActive(false)
          }
        }

        instanceRef.current = kernel.droppable(node, droppableOptions)
        registration.current = droppableOptions
      }
    },
    [kernel, id]
  )

  // Update instance when options change
  useEffect(() => {
    if (instanceRef.current) {
      if (disabled) {
        instanceRef.current.disable()
      } else {
        instanceRef.current.enable()
      }
    }
  }, [disabled])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (instanceRef.current) {
        instanceRef.current.destroy()
        instanceRef.current = null
      }
    }
  }, [])

  const attributes = useMemo(
    () => ({
      'data-droppable-id': id,
      'data-droppable-disabled': disabled,
      'aria-dropeffect': disabled ? 'none' : 'move'
    }),
    [id, disabled]
  )

  return {
    setNodeRef,
    isOver,
    isActive,
    attributes
  }
}
