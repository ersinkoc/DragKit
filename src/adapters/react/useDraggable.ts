/**
 * useDraggable Hook
 * Makes an element draggable
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  type PointerEvent as ReactPointerEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react'
import { useDragKitContext } from './context'
import type {
  DraggableInstance,
  DraggableOptions,
  DragData,
  Position,
  Transform,
} from '../../types'

export interface UseDraggableOptions {
  /** Unique identifier for this draggable */
  id: string

  /** Data to attach to this draggable */
  data?: DragData

  /** CSS selector for the drag handle */
  handle?: string

  /** Whether this draggable is disabled */
  disabled?: boolean

  /** Restrict movement to an axis */
  axis?: 'x' | 'y' | 'both'
}

export interface UseDraggableReturn {
  /** Ref to attach to the draggable element */
  setNodeRef: (node: HTMLElement | null) => void

  /** Whether this element is currently being dragged */
  isDragging: boolean

  /** Attributes to spread on the draggable element */
  attributes: {
    role: string
    tabIndex: number
    'aria-roledescription': string
    'aria-describedby': string | undefined
    'aria-disabled': boolean
    'data-draggable-id': string
  }

  /** Event listeners to spread on the draggable element */
  listeners: {
    onPointerDown: (e: ReactPointerEvent) => void
    onKeyDown: (e: ReactKeyboardEvent) => void
  }

  /** Current transform (position offset) */
  transform: Transform | null

  /** Current position */
  position: Position | null
}

const emptyData: DragData = {}

export function useDraggable(options: UseDraggableOptions): UseDraggableReturn {
  const { id, data = emptyData, handle, disabled = false, axis = 'both' } = options

  const { kernel, activeDraggableId, instructionsId } = useDragKitContext()
  const nodeRef = useRef<HTMLElement | null>(null)
  const instanceRef = useRef<DraggableInstance | null>(null)
  const inputs = useRef({ data, handle, disabled, axis })
  const registration = useRef<DraggableOptions | null>(null)
  useLayoutEffect(() => {
    inputs.current = { data, handle, disabled, axis }
    if (registration.current) Object.assign(registration.current, { data, handle, axis })
  }, [data, handle, disabled, axis])

  const [isDragging, setIsDragging] = useState(false)
  const [transform, setTransform] = useState<Transform | null>(null)
  const [position, setPosition] = useState<Position | null>(null)

  // Track if this specific draggable is active
  const isActive = activeDraggableId === id

  useEffect(() => {
    setIsDragging(isActive)
  }, [isActive])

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
        const draggableOptions: DraggableOptions = {
          id,
          ...inputs.current,
          onDragStart: () => {
            setIsDragging(true)
          },
          onDragMove: (event) => {
            setPosition(event.position)
            setTransform({
              x: event.delta.x,
              y: event.delta.y,
            })
          },
          onDragEnd: () => {
            setIsDragging(false)
            setTransform(null)
            setPosition(null)
          },
          onDragCancel: () => {
            setIsDragging(false)
            setTransform(null)
            setPosition(null)
          },
        }

        instanceRef.current = kernel.draggable(node, draggableOptions)
        registration.current = draggableOptions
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

  // Keyboard handler for accessibility
  const handleKeyDown = useCallback(
    (e: ReactKeyboardEvent) => {
      if (disabled || e.target !== e.currentTarget) return

      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        // Trigger drag start via keyboard
        // The sensor will handle the actual activation
      }
    },
    [disabled]
  )

  // Pointer down handler
  const handlePointerDown = useCallback((_e: ReactPointerEvent) => {
    // The sensor attached to the element will handle this
  }, [])

  const attributes = useMemo(
    () => ({
      role: 'button',
      tabIndex: disabled ? -1 : 0,
      'aria-roledescription': 'draggable',
      'aria-describedby': instructionsId,
      'aria-disabled': disabled,
      'data-draggable-id': id,
    }),
    [id, disabled, instructionsId]
  )

  const listeners = useMemo(
    () => ({
      onPointerDown: handlePointerDown,
      onKeyDown: handleKeyDown,
    }),
    [handlePointerDown, handleKeyDown]
  )

  return {
    setNodeRef,
    isDragging,
    attributes,
    listeners,
    transform,
    position,
  }
}
