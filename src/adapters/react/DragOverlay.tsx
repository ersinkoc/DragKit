/**
 * DragOverlay Component
 * Renders a visual overlay during drag operations
 */
import type React from 'react'
import { useEffect, useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useDragKitContext } from './context'
import type { Position, Transform } from '../../types'

export interface DragOverlayProps {
  /** Content to render in the overlay */
  children?: React.ReactNode

  /** Class name to apply to the overlay container */
  className?: string

  /** Style to apply to the overlay container */
  style?: React.CSSProperties

  /** Whether to show a drop animation */
  dropAnimation?: {
    duration?: number
    easing?: string
  } | null

  /** Z-index for the overlay */
  zIndex?: number

  /** Adjust position of the overlay */
  adjustScale?: boolean
}

export function DragOverlay({
  children,
  className,
  style,
  dropAnimation = { duration: 250, easing: 'ease' },
  zIndex = 9999,
  adjustScale = false,
}: DragOverlayProps) {
  const { kernel, activeDraggableId } = useDragKitContext()

  const [position, setPosition] = useState<Position | null>(null)
  const [transform, setTransform] = useState<Transform | null>(null)
  const [isAnimating, setIsAnimating] = useState(false)
  const [initialRect, setInitialRect] = useState<DOMRect | null>(null)

  const overlayRef = useRef<HTMLDivElement>(null)
  const dropTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Read the latest prop without resubscribing on every render (inline objects).
  const animationRef = useRef(dropAnimation)
  animationRef.current = dropAnimation

  // Subscribe to drag events
  useEffect(() => {
    if (!kernel) return

    const stopTimer = () => {
      if (dropTimer.current !== null) clearTimeout(dropTimer.current)
      dropTimer.current = null
    }
    const reset = () => {
      stopTimer()
      setPosition(null)
      setTransform(null)
      setInitialRect(null)
      setIsAnimating(false)
    }

    const unsubStart = kernel.on('drag:start', (event) => {
      // A new drag supersedes the previous drop animation.
      stopTimer()
      setInitialRect(event.draggable.element.getBoundingClientRect())
      setPosition(event.position)
      setTransform({ x: 0, y: 0 })
      setIsAnimating(false)
    })

    const unsubMove = kernel.on('drag:move', (event) => {
      setPosition(event.position)
      // The overlay is fixed to the viewport: page or list scrolling does not move it.
      const scroll = event.scroll ?? { x: 0, y: 0 }
      setTransform({ x: event.delta.x - scroll.x, y: event.delta.y - scroll.y })
    })

    const unsubEnd = kernel.on('drag:end', () => {
      const animation = animationRef.current
      if (animation) {
        stopTimer()
        setIsAnimating(true)
        dropTimer.current = setTimeout(reset, animation.duration ?? 250)
      } else {
        reset()
      }
    })

    const unsubCancel = kernel.on('drag:cancel', reset)

    return () => {
      stopTimer()
      unsubStart()
      unsubMove()
      unsubEnd()
      unsubCancel()
    }
  }, [kernel])

  // Don't render if no active draggable and not animating
  if (!activeDraggableId && !isAnimating) {
    return null
  }

  // Don't render if no children provided
  if (!children) {
    return null
  }

  const overlayStyle: React.CSSProperties = {
    position: 'fixed',
    top: 0,
    left: 0,
    zIndex,
    pointerEvents: 'none',
    touchAction: 'none',
    // The overlay starts where the dragged element is and follows the pointer delta.
    ...(position && transform
      ? {
          transform: initialRect
            ? `translate3d(${initialRect.left + transform.x}px, ${initialRect.top + transform.y}px, 0)`
            : `translate3d(${position.x}px, ${position.y}px, 0)`,
          transition:
            isAnimating && dropAnimation
              ? `transform ${dropAnimation.duration ?? 250}ms ${dropAnimation.easing ?? 'ease'}`
              : undefined,
        }
      : {}),
    ...(initialRect && adjustScale
      ? {
          width: initialRect.width,
          height: initialRect.height,
        }
      : {}),
    ...style,
  }

  const overlay = (
    <div
      ref={overlayRef}
      className={className}
      style={overlayStyle}
      role="presentation"
      aria-hidden="true"
    >
      {children}
    </div>
  )

  // Render in a portal to avoid stacking context issues
  return createPortal(overlay, document.body)
}
