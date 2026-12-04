/**
 * DragKit React Provider
 */
import type React from 'react'
import { useEffect, useState, useMemo } from 'react'
import { DragKitContext, type DragKitContextValue } from './context'
import { type DragKitKernel, createDragKit } from '../../kernel'
import { keyboardSensor } from '../../plugins/optional/keyboard-sensor'
import { callUser } from '../../utils/callback'
import type {
  KernelOptions,
  DragStartEvent,
  DragEndEvent,
  DragMoveEvent,
  DragCancelEvent,
  CollisionAlgorithm,
  CollisionFn,
  AutoScrollOptions,
} from '../../types'

export interface DragProviderProps {
  children: React.ReactNode

  /** Collision detection algorithm */
  collisionDetection?: CollisionAlgorithm | CollisionFn

  /** Scroll the window and scrollable drop zones when dragging near their edges */
  autoScroll?: boolean | AutoScrollOptions

  /** Keyboard dragging, screen reader instructions and live announcements (default true) */
  accessibility?: boolean

  /** Animation options */
  animation?: { duration: number; easing: string } | false

  /** Callback when drag starts */
  onDragStart?: (event: DragStartEvent) => void

  /** Callback when dragging */
  onDragMove?: (event: DragMoveEvent) => void

  /** Callback when drag ends */
  onDragEnd?: (event: DragEndEvent) => void

  /** Callback when drag is cancelled */
  onDragCancel?: (event: DragCancelEvent) => void
}

let providers = 0

/** Read by screen readers through `aria-describedby` on every draggable. */
const INSTRUCTIONS =
  'To pick up a draggable item, press space or enter. ' +
  'While dragging, use the arrow keys to move the item. ' +
  'Press space or enter again to drop the item, or press escape to cancel.'

export function DragProvider({
  children,
  collisionDetection = 'pointer',
  autoScroll = false,
  accessibility = true,
  animation = { duration: 200, easing: 'ease-out' },
  onDragStart,
  onDragMove,
  onDragEnd,
  onDragCancel,
}: DragProviderProps) {
  const [kernel, setKernel] = useState<DragKitKernel | null>(null)
  const [instructionsId] = useState(() => `dragkit-instructions-${++providers}`)
  const [activeDraggableId, setActiveDraggableId] = useState<string | null>(null)
  const [activeDroppableId, setActiveDroppableId] = useState<string | null>(null)

  // Initialize kernel
  useEffect(() => {
    let mounted = true
    let kernelInstance: DragKitKernel | null = null

    const initKernel = async () => {
      const options: Partial<KernelOptions> = {
        collision: collisionDetection,
        autoScroll,
        accessibility,
        animation,
        plugins: accessibility ? [keyboardSensor({ directionalTargets: true })] : [],
      }

      kernelInstance = await createDragKit(options)

      if (mounted) {
        setKernel(kernelInstance)
      } else {
        await kernelInstance.destroy()
      }
    }

    void initKernel()

    return () => {
      mounted = false
      if (kernelInstance) {
        void kernelInstance.destroy()
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 1.x: the kernel is created once on mount
  }, [])

  // Subscribe to events
  useEffect(() => {
    if (!kernel) return

    const unsubscribers: (() => void)[] = []

    // Drag start
    unsubscribers.push(
      kernel.on('drag:start', (event) => {
        setActiveDraggableId(event.draggable.id)
        callUser('onDragStart', onDragStart, event)
      })
    )

    // Drag move
    unsubscribers.push(
      kernel.on('drag:move', (event) => {
        callUser('onDragMove', onDragMove, event)
      })
    )

    // Drag over
    unsubscribers.push(
      kernel.on('drag:over', (event) => {
        setActiveDroppableId(event.droppable?.id ?? null)
      })
    )

    // Drag end
    unsubscribers.push(
      kernel.on('drag:end', (event) => {
        setActiveDraggableId(null)
        setActiveDroppableId(null)
        callUser('onDragEnd', onDragEnd, event)
      })
    )

    // Drag cancel
    unsubscribers.push(
      kernel.on('drag:cancel', (event) => {
        setActiveDraggableId(null)
        setActiveDroppableId(null)
        callUser('onDragCancel', onDragCancel, event)
      })
    )

    return () => {
      unsubscribers.forEach((unsub) => unsub())
    }
  }, [kernel, onDragStart, onDragMove, onDragEnd, onDragCancel])

  // Update collision detection when prop changes
  useEffect(() => {
    if (kernel && collisionDetection) {
      kernel.setCollisionAlgorithm(collisionDetection)
    }
  }, [kernel, collisionDetection])

  const contextValue = useMemo<DragKitContextValue>(
    () => ({
      kernel,
      activeDraggableId,
      activeDroppableId,
      instructionsId: accessibility ? instructionsId : undefined,
    }),
    [kernel, activeDraggableId, activeDroppableId, accessibility, instructionsId]
  )

  if (!kernel) {
    return null
  }

  return (
    <DragKitContext.Provider value={contextValue}>
      {children}
      {accessibility && (
        <div id={instructionsId} style={{ display: 'none' }}>
          {INSTRUCTIONS}
        </div>
      )}
    </DragKitContext.Provider>
  )
}
