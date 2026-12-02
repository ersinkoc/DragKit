// @vitest-environment jsdom
/**
 * Click suppression after a drag. Runs in jsdom: happy-dom 12 keeps calling
 * target listeners after a capturing listener stops propagation.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDragKit, type DragKitKernel } from '../../src'
import { layout, pointer } from '../helpers/dom'

let kernel: DragKitKernel | null = null

afterEach(async () => {
  await kernel?.destroy()
  kernel = null
  document.body.innerHTML = ''
})

describe('click after drag', () => {
  it('suppresses the click that follows a real drag, but not a plain click', async () => {
    kernel = await createDragKit()
    const element = card()
    const onClick = vi.fn()
    element.addEventListener('click', onClick)
    kernel.draggable(element, { id: 'card' })

    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 60, 10)
    pointer('pointerup', element, 60, 10)
    element.click()
    expect(onClick).not.toHaveBeenCalled()

    pointer('pointerdown', element, 10, 10)
    pointer('pointerup', element, 10, 10)
    element.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('lets clicks through again after the drag task ends', async () => {
    kernel = await createDragKit()
    const element = card()
    const onClick = vi.fn()
    element.addEventListener('click', onClick)
    kernel.draggable(element, { id: 'card' })
    pointer('pointerdown', element, 10, 10)
    pointer('pointermove', document, 60, 10)
    pointer('pointerup', element, 60, 10)
    await new Promise((resolve) => setTimeout(resolve, 0))
    element.click()
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

function card(): HTMLElement {
  const element = document.createElement('div')
  document.body.appendChild(element)
  return layout(element, { left: 0, top: 0, width: 100, height: 40 })
}
