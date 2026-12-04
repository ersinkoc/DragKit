import type { DragOverEvent, DroppableInstance, Kernel } from '../../types'
import { callUser } from '../../utils/callback'

export function changeDropTarget(
  kernel: Kernel,
  base: Omit<DragOverEvent, 'type' | 'droppable'>,
  previous: DroppableInstance | null,
  target: DroppableInstance | null
): void {
  if (previous && previous !== target) {
    previous.setOver(false)
    const leave = { ...base, type: 'drag:leave' as const, droppable: previous }
    kernel.emit(leave)
    callUser('onDragLeave', previous.options.onDragLeave, leave)
  }
  if (target && previous !== target) {
    target.setOver(true)
    const enter = { ...base, type: 'drag:enter' as const, droppable: target }
    kernel.emit(enter)
    callUser('onDragEnter', target.options.onDragEnter, enter)
  }
  const over = { ...base, type: 'drag:over' as const, droppable: target }
  kernel.emit(over)
  if (target) callUser('onDragOver', target.options.onDragOver, over)
}
