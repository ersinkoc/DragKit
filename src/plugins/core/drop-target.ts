import type { DragOverEvent, DroppableInstance, Kernel } from '../../types'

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
    previous.options.onDragLeave?.(leave)
  }
  if (target && previous !== target) {
    target.setOver(true)
    const enter = { ...base, type: 'drag:enter' as const, droppable: target }
    kernel.emit(enter)
    target.options.onDragEnter?.(enter)
  }
  const over = { ...base, type: 'drag:over' as const, droppable: target }
  kernel.emit(over)
  target?.options.onDragOver?.(over)
}
