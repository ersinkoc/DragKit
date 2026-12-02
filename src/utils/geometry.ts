/**
 * Geometry Utilities
 * Math functions for position, rect, and collision calculations
 */

import type { Position } from '../types'

/**
 * Check if two rectangles intersect
 */
export function rectangleIntersection(a: DOMRect, b: DOMRect): boolean {
  return !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom)
}

/**
 * Get the center point of a rectangle
 */
export function getCenter(rect: DOMRect): Position {
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

/**
 * Check if a point is inside a rectangle
 */
export function pointInside(point: Position, rect: DOMRect): boolean {
  return (
    point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom
  )
}

/**
 * Calculate distance between two points
 */
export function getDistance(a: Position, b: Position): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  return Math.sqrt(dx * dx + dy * dy)
}

/**
 * Clamp a number between min and max
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

/**
 * Calculate the area of a rectangle
 */
export function getArea(rect: DOMRect): number {
  return rect.width * rect.height
}

/**
 * Calculate intersection area between two rectangles
 */
export function getIntersectionArea(a: DOMRect, b: DOMRect): number {
  if (!rectangleIntersection(a, b)) return 0

  const left = Math.max(a.left, b.left)
  const right = Math.min(a.right, b.right)
  const top = Math.max(a.top, b.top)
  const bottom = Math.min(a.bottom, b.bottom)

  return (right - left) * (bottom - top)
}

/**
 * Get corners of a rectangle
 */
export function getCorners(rect: DOMRect): Position[] {
  return [
    { x: rect.left, y: rect.top }, // top-left
    { x: rect.right, y: rect.top }, // top-right
    { x: rect.right, y: rect.bottom }, // bottom-right
    { x: rect.left, y: rect.bottom }, // bottom-left
  ]
}

/** The layout box of an element without the inline translate DragKit applied to it. */
export function slotOf(element: HTMLElement): DOMRect {
  const rect = element.getBoundingClientRect()
  const match = /translate(?:3d)?\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(element.style.transform)
  if (!match) return rect
  return new DOMRect(
    rect.left - Number(match[1]),
    rect.top - Number(match[2]),
    rect.width,
    rect.height
  )
}

/** Grid preview translations do not move the underlying drop slot. */
export function sortableSlot(
  element: HTMLElement,
  rect = element.getBoundingClientRect()
): DOMRect {
  let { x, y } = rect
  for (
    let item = element.closest('[data-sortable-id]');
    item;
    item = item.parentElement?.closest('[data-sortable-id]') ?? null
  ) {
    const transform = getComputedStyle(item).transform
    if (transform && transform !== 'none') {
      const matrix = new DOMMatrixReadOnly(transform)
      if (matrix.a !== 1 || matrix.b || matrix.c || matrix.d !== 1) continue
      x -= matrix.m41
      y -= matrix.m42
    }
  }
  return x === rect.x && y === rect.y ? rect : new DOMRect(x, y, rect.width, rect.height)
}

type Bounds =
  | 'parent'
  | 'window'
  | 'body'
  | HTMLElement
  | { top?: number; right?: number; bottom?: number; left?: number }

/** Resolve a `bounds` option to a viewport rectangle. */
export function resolveBounds(bounds: Bounds, element: HTMLElement): DOMRect | null {
  const view = element.ownerDocument.defaultView ?? window
  if (bounds === 'window') return new DOMRect(0, 0, view.innerWidth, view.innerHeight)
  if (bounds === 'body') return element.ownerDocument.body.getBoundingClientRect()
  if (bounds === 'parent') return element.parentElement?.getBoundingClientRect() ?? null
  if (typeof (bounds as HTMLElement).getBoundingClientRect === 'function') {
    return (bounds as HTMLElement).getBoundingClientRect()
  }
  const box = bounds as Exclude<Bounds, string | HTMLElement>
  const left = box.left ?? 0
  const top = box.top ?? 0
  return new DOMRect(
    left,
    top,
    (box.right ?? view.innerWidth) - left,
    (box.bottom ?? view.innerHeight) - top
  )
}

/** Clamp a translation so `rect` (its untransformed box) stays inside `bounds`. */
export function clampDelta(delta: Position, rect: DOMRect, bounds: DOMRect): Position {
  return {
    x: Math.max(bounds.left - rect.left, Math.min(bounds.right - rect.right, delta.x)),
    y: Math.max(bounds.top - rect.top, Math.min(bounds.bottom - rect.bottom, delta.y)),
  }
}
