import type { DraggableInstance, DroppableInstance, Position } from '../../types'
import { getCenter, sortableSlot } from '../../utils/geometry'

export function directionalTarget(
  draggable: DraggableInstance,
  position: Position,
  direction: Position,
  droppables: Iterable<DroppableInstance>
): { target: DroppableInstance; center: Position } | null {
  const horizontal = direction.x !== 0
  const sign = Math.sign(horizontal ? direction.x : direction.y)
  let best: { target: DroppableInstance; center: Position } | null = null
  let bestDistance = Infinity
  for (const target of droppables) {
    const element = target.element
    if (!element.isConnected || draggable.element.contains(element) || !target.canAccept(draggable))
      continue
    const bounds = sortableSlot(element, target.getRect())
    if (!bounds.width || !bounds.height) continue
    const visibility = element.ownerDocument.defaultView?.getComputedStyle(element).visibility
    if (visibility === 'hidden' || visibility === 'collapse') continue
    const center = getCenter(bounds)
    const forward = sign * (horizontal ? center.x - position.x : center.y - position.y)
    if (forward < 1) continue
    const side = horizontal ? center.y - position.y : center.x - position.x
    const distance = Math.hypot(forward, 2 * side)
    if (distance < bestDistance) {
      best = { target, center }
      bestDistance = distance
    }
  }
  return best
}
