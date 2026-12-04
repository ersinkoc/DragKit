/**
 * Call a user callback from a path where nobody can catch its error (pointer
 * and keyboard events, kernel event handlers). A throw, or a promise the
 * callback returns that rejects, is reported with `console.error` and does not
 * stop the caller: the remaining callbacks and the drag / sort bookkeeping
 * still run.
 */
export function callUser<A extends unknown[], R>(
  name: string,
  callback: ((...args: A) => R) | undefined,
  ...args: A
): R | undefined {
  if (!callback) return undefined
  try {
    const result = callback(...args)
    if (isPromiseLike(result)) result.then(undefined, (error: unknown) => report(name, error))
    return result
  } catch (error) {
    report(name, error)
    return undefined
  }
}

export function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function'
}

function report(name: string, error: unknown): void {
  console.error(`[dragkit] Error in ${name}:`, error)
}
