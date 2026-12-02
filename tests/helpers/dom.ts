/**
 * DOM helpers for integration tests: fixed layout boxes and pointer/keyboard input.
 */

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

function parseTranslate(transform: string): { x: number; y: number } {
  const match = /translate(?:3d)?\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(transform)
  return match ? { x: Number(match[1]), y: Number(match[2]) } : { x: 0, y: 0 }
}

/**
 * Give an element a layout box. Like a browser, the reported rect includes the
 * element's own CSS translate so tests see where the element is painted.
 */
export function layout(element: HTMLElement, box: Box): HTMLElement {
  element.getBoundingClientRect = () => {
    const shift = parseTranslate(element.style.transform)
    const left = box.left + shift.x
    const top = box.top + shift.y
    return new DOMRect(left, top, box.width, box.height)
  }
  return element
}

export function pointer(
  type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel',
  target: EventTarget,
  x: number,
  y: number,
  init: Partial<PointerEventInit> = {}
): PointerEvent {
  const event = new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
    pointerId: 1,
    pointerType: 'mouse',
    ...init,
  })
  target.dispatchEvent(event)
  return event
}

export function key(
  target: EventTarget,
  code: string,
  init: Partial<KeyboardEventInit> = {}
): KeyboardEvent {
  const keyName = code === 'Space' ? ' ' : code
  const event = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    code,
    key: keyName,
    ...init,
  })
  target.dispatchEvent(event)
  return event
}

/** Track listeners that are currently attached to a target (removal and AbortSignal aware). */
export function trackListeners(target: EventTarget): {
  active: () => string[]
  restore: () => void
} {
  type Entry = { type: string; listener: unknown; capture: boolean }
  const live = new Set<Entry>()
  const add = target.addEventListener
  const remove = target.removeEventListener
  const captureOf = (options: unknown) =>
    typeof options === 'boolean'
      ? options
      : Boolean((options as AddEventListenerOptions | undefined)?.capture)
  const find = (type: string, listener: unknown, capture: boolean) =>
    [...live].find(
      (entry) => entry.type === type && entry.listener === listener && entry.capture === capture
    )
  target.addEventListener = function (
    this: EventTarget,
    type: string,
    listener: any,
    options?: any
  ) {
    const capture = captureOf(options)
    const signal: AbortSignal | undefined =
      typeof options === 'object' ? options?.signal : undefined
    if (!find(type, listener, capture) && !signal?.aborted) {
      const entry = { type, listener, capture }
      live.add(entry)
      signal?.addEventListener('abort', () => live.delete(entry), { once: true })
    }
    return add.call(this, type, listener, options)
  } as typeof target.addEventListener
  target.removeEventListener = function (
    this: EventTarget,
    type: string,
    listener: any,
    options?: any
  ) {
    const entry = find(type, listener, captureOf(options))
    if (entry) live.delete(entry)
    return remove.call(this, type, listener, options)
  } as typeof target.removeEventListener
  return {
    active: () => [...live].map((entry) => entry.type).sort(),
    restore: () => {
      target.addEventListener = add
      target.removeEventListener = remove
    },
  }
}
