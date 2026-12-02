/**
 * Real-browser checks (Chromium): trusted mouse and touch input, hit testing,
 * pointer capture, scrolling and focus. Run with `npm run test:browser`.
 */
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { commands, userEvent } from 'vitest/browser'
import { createDragKit } from '../../src/index'
import type { DragKitKernel, KernelOptions, Plugin, SortEndEvent } from '../../src/index'
import { keyboardSensor } from '../../src/plugins'
import { trackListeners } from '../helpers/dom'
import type { AutoScrollAPI } from '../../src/plugins/optional/auto-scroll'

type Kind = 'mouse' | 'touch'

declare module 'vitest/browser' {
  interface BrowserCommands {
    pointer(
      kind: Kind,
      action: 'down' | 'move' | 'up',
      x: number,
      y: number,
      steps?: number
    ): Promise<void>
  }
}

const cleanups: Array<() => unknown> = []
/** Pointers still pressed, released after a failed test so the next one starts clean. */
const pressed = new Set<Kind>()

beforeEach(() => {
  document.body.style.margin = '0'
})

afterEach(async () => {
  for (const kind of pressed) await commands.pointer(kind, 'up', 0, 0).catch(() => {})
  pressed.clear()
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
  document.body.replaceChildren()
  document.body.removeAttribute('style')
  window.scrollTo(0, 0)
})

/** Two frames: Chromium dispatches pointermove aligned to animation frames. */
const frames = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  )

async function input(kind: Kind, action: 'down' | 'move' | 'up', x: number, y: number, steps = 1) {
  await commands.pointer(kind, action, x, y, steps)
  if (action === 'down') pressed.add(kind)
  if (action === 'up') pressed.delete(kind)
  await frames()
}

function fixture(html: string): HTMLElement {
  const root = document.createElement('div')
  root.innerHTML = html
  document.body.append(root)
  return root
}

const byId = (id: string) => document.getElementById(id)!

async function kit(options?: Partial<KernelOptions>): Promise<DragKitKernel> {
  const kernel = await createDragKit({ animation: false, ...options })
  cleanups.push(() => kernel.destroy())
  return kernel
}

function center(element: Element) {
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

/** A tall page, so the window can scroll and a touch could pan it. */
function tallPage() {
  const spacer = document.createElement('div')
  spacer.style.height = '3000px'
  document.body.append(spacer)
}

function list(id: string, count: number, style = ''): HTMLElement {
  const items = Array.from(
    { length: count },
    (_, index) =>
      `<li data-item-id="${index}" tabindex="0" style="height:40px;margin:0">${index}</li>`
  ).join('')
  return fixture(
    `<ul id="${id}" style="list-style:none;margin:0;padding:0;width:200px;${style}">${items}</ul>`
  ).firstElementChild as HTMLElement
}

const order = (container: HTMLElement) =>
  Array.from(container.children, (child) => child.getAttribute('data-item-id'))

for (const kind of ['mouse', 'touch'] as const) {
  test(`${kind}: a real drag follows the pointer and drops on the zone under it`, async () => {
    tallPage()
    fixture(`
      <div id="box" style="position:absolute;left:20px;top:20px;width:80px;height:80px;background:teal"></div>
      <div id="zone" style="position:absolute;left:300px;top:20px;width:120px;height:120px;background:#eee"></div>
    `)
    const kernel = await kit()
    const box = byId('box')
    const zone = byId('zone')
    const types: string[] = []
    const cancel = vi.fn()
    const drop = vi.fn()
    kernel.draggable(box, {
      id: 'box',
      onDragStart: (event) => types.push((event.originalEvent as PointerEvent).pointerType),
      onDragCancel: cancel,
    })
    kernel.droppable(zone, { id: 'zone', overClass: 'over', onDrop: drop })
    expect(box.style.touchAction).toBe('none')

    await input(kind, 'down', 60, 60)
    await input(kind, 'move', 360, 80, 10)
    // The element moved exactly as far as the pointer, and hit testing finds it there.
    expect(box.getBoundingClientRect().left).toBeCloseTo(320, 0)
    expect(box.getBoundingClientRect().top).toBeCloseTo(40, 0)
    expect(document.elementsFromPoint(360, 80)).toContain(box)
    expect(zone.classList.contains('over')).toBe(true)
    // A touch drag must not pan the page (touch-action: none on the draggable).
    expect(window.scrollY).toBe(0)

    await input(kind, 'up', 360, 80)
    expect(cancel).not.toHaveBeenCalled()
    expect(drop).toHaveBeenCalledTimes(1)
    expect(drop.mock.calls[0]![0]).toMatchObject({ dropped: true, droppable: { id: 'zone' } })
    expect(types).toEqual([kind])
    expect(box.style.transform).toBe('')
    expect(zone.classList.contains('over')).toBe(false)
  })

  test(`${kind}: sorting a list with real input`, async () => {
    tallPage()
    const ul = list('list', 5, 'position:absolute;left:0;top:0')
    const kernel = await kit()
    const end = vi.fn<(event: SortEndEvent) => void>()
    kernel.sortable(ul, { id: 'list', items: ['0', '1', '2', '3', '4'], onSortEnd: end })

    await input(kind, 'down', 100, 20)
    // Past the middle of item 3: the dragged item lands after it.
    await input(kind, 'move', 100, 150, 12)
    await input(kind, 'up', 100, 150)
    expect(end).toHaveBeenCalledTimes(1)
    expect(end.mock.calls[0]![0]).toMatchObject({ oldIndex: 0, newIndex: 3 })
    expect(order(ul)).toEqual(['1', '2', '3', '0', '4'])
    expect(window.scrollY).toBe(0)
  })

  test(`${kind}: losing pointer capture mid-drag does not end the drag`, async () => {
    fixture(`
      <div id="box" style="position:absolute;left:20px;top:20px;width:80px;height:80px;background:teal"></div>
      <div id="other" style="position:absolute;left:20px;top:300px;width:80px;height:80px"></div>
      <div id="zone" style="position:absolute;left:300px;top:20px;width:120px;height:120px"></div>
    `)
    const kernel = await kit()
    const box = byId('box')
    const other = byId('other')
    const lost = vi.fn()
    const cancel = vi.fn()
    const drop = vi.fn()
    // App code that captures the pointer (as many widgets do); touch is captured implicitly.
    box.addEventListener('pointerdown', (event) => box.setPointerCapture(event.pointerId))
    box.addEventListener('lostpointercapture', lost)
    let pointerId = -1
    box.addEventListener('pointermove', (event) => (pointerId = event.pointerId))
    kernel.draggable(box, { id: 'box', onDragCancel: cancel })
    kernel.droppable(byId('zone'), { id: 'zone', onDrop: drop })

    await input(kind, 'down', 60, 60)
    await input(kind, 'move', 150, 70, 4)
    expect(box.hasPointerCapture(pointerId)).toBe(true)
    // Another element takes the capture, then lets it go.
    other.setPointerCapture(pointerId)
    await input(kind, 'move', 250, 75, 4)
    expect(lost).toHaveBeenCalled()
    other.releasePointerCapture(pointerId)
    await input(kind, 'move', 360, 80, 4)
    expect(document.elementsFromPoint(360, 80)).toContain(box)
    await input(kind, 'up', 360, 80)
    expect(cancel).not.toHaveBeenCalled()
    expect(drop).toHaveBeenCalledTimes(1)
    expect(box.style.transform).toBe('')
  })
}

/**
 * Drag item 0 of a sortable to the bottom edge and hold the pointer still while
 * auto-scroll runs: the element must stay under the pointer in every painted
 * frame, the drop index must match the slot under the pointer, and scrolling
 * must stop at the end of the content (the dragged item's own translate must
 * not grow the scrollable area).
 */
async function autoScrollSort(scroller: 'list' | 'window') {
  const inList = scroller === 'list'
  if (!inList) tallPage()
  const ul = list(
    'list',
    30,
    inList ? 'position:absolute;left:50px;top:50px;height:200px;overflow:auto' : 'margin-top:50px'
  )
  if (!inList) document.body.prepend(ul.parentElement!)
  const kernel = await kit({
    autoScroll: inList
      ? { scrollableElements: [ul], scrollWindow: false, speed: 20, threshold: 50 }
      : { scrollWindow: true, speed: 40, threshold: 50 },
  })
  const api = kernel.getPlugin<Plugin & { api?: AutoScrollAPI }>('auto-scroll')!.api!
  const items = Array.from({ length: 30 }, (_, index) => String(index))
  const end = vi.fn<(event: SortEndEvent) => void>()
  const moves: number[] = []
  kernel.sortable(ul, {
    id: 'list',
    items,
    onSortMove: (event) => moves.push(event.newIndex),
    onSortEnd: end,
  })
  const scrollTop = () => (inList ? ul.scrollTop : window.scrollY)
  const max = inList
    ? ul.scrollHeight - ul.clientHeight
    : document.documentElement.scrollHeight - window.innerHeight
  // Content coordinates of the item centres before the drag (the oracle).
  const centres = Array.from(ul.children, (child) => center(child).y + scrollTop())
  const indexUnder = (y: number) => centres.slice(1).filter((centre) => centre < y).length
  const dragged = ul.children[0] as HTMLElement
  /** Where the dragged item is painted: measured in a frame callback, after auto-scroll's own. */
  const painted = () =>
    new Promise<{ x: number; y: number }>((resolve) =>
      requestAnimationFrame(() => resolve(center(dragged)))
    )

  const start = center(dragged)
  const pointer = { x: start.x, y: inList ? 235 : 585 }
  await input('mouse', 'down', start.x, start.y)
  await input('mouse', 'move', pointer.x, pointer.y, 8)
  for (let sample = 0; sample < 3; sample++) {
    const before = scrollTop()
    await vi.waitFor(() => expect(scrollTop()).toBeGreaterThan(before + 40), { timeout: 3000 })
    const now = await painted()
    expect(Math.abs(now.x - pointer.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(now.y - pointer.y)).toBeLessThanOrEqual(1)
  }

  // Stop mid-list: the preview already shows the index under the still pointer.
  api.disable()
  await frames()
  expect(scrollTop()).toBeLessThan(max)
  expect(moves.at(-1)).toBe(indexUnder(pointer.y + scrollTop()))
  expect(document.elementFromPoint(pointer.x, pointer.y)).toBe(dragged)

  // Scroll on (a 1px nudge restarts auto-scroll) until it stops by itself.
  api.enable()
  pointer.x += 1
  await input('mouse', 'move', pointer.x, pointer.y)
  await vi.waitFor(() => expect(scrollTop()).toBeGreaterThanOrEqual(max), { timeout: 5000 })
  await frames()
  await frames()
  expect(scrollTop()).toBe(max)
  const now = await painted()
  expect(Math.abs(now.y - pointer.y)).toBeLessThanOrEqual(1)
  const expected = indexUnder(pointer.y + max)
  expect(moves.at(-1)).toBe(expected)

  await input('mouse', 'up', pointer.x, pointer.y)
  expect(end).toHaveBeenCalledTimes(1)
  expect(end.mock.calls[0]![0].newIndex).toBe(expected)
  expect(order(ul).indexOf('0')).toBe(expected)
  expect(scrollTop()).toBe(max)
}

test('auto-scroll of a list under a still pointer keeps the item under it and sorts there', () =>
  autoScrollSort('list'))

test('auto-scroll of the window under a still pointer keeps the item under it and sorts there', () =>
  autoScrollSort('window'))

test('keyboard sorting keeps focus on the moved item', async () => {
  const ul = list('list', 4)
  const kernel = await kit({ plugins: [keyboardSensor({ moveDistance: 45 })] })
  const end = vi.fn<(event: SortEndEvent) => void>()
  kernel.sortable(ul, { id: 'list', items: ['0', '1', '2', '3'], onSortEnd: end })
  const item = ul.children[0] as HTMLElement
  item.focus()

  await userEvent.keyboard('[Space]')
  expect(kernel.isDragging()).toBe(true)
  await userEvent.keyboard('[ArrowDown][ArrowDown]')
  await userEvent.keyboard('[Space]')
  expect(kernel.isDragging()).toBe(false)
  expect(order(ul)).toEqual(['1', '2', '0', '3'])
  expect(end.mock.calls[0]![0]).toMatchObject({ oldIndex: 0, newIndex: 2 })
  expect(document.activeElement).toBe(item)

  // Still focused: the next keyboard sort starts from the new place.
  await userEvent.keyboard('[Enter][ArrowUp][ArrowUp][Enter]')
  expect(order(ul)).toEqual(['0', '1', '2', '3'])
  expect(document.activeElement).toBe(item)
  expect(end).toHaveBeenCalledTimes(2)
})

test('a keyboard drag restores the inline transform of the app', async () => {
  fixture(
    `<div id="box" tabindex="0" style="position:absolute;left:20px;top:20px;width:80px;height:80px;transform:scale(1)"></div>`
  )
  const kernel = await kit({ plugins: [keyboardSensor({ moveDistance: 20 })] })
  const box = byId('box')
  kernel.draggable(box, { id: 'box' })
  box.focus()
  for (const end of ['[Space]', '{Escape}']) {
    await userEvent.keyboard('[Space][ArrowRight][ArrowDown]')
    expect(kernel.isDragging()).toBe(true)
    expect(box.getBoundingClientRect().left).toBeCloseTo(40, 0)
    await userEvent.keyboard(end)
    expect(kernel.isDragging()).toBe(false)
    expect(box.style.transform).toBe('scale(1)')
    expect(box.getBoundingClientRect().left).toBeCloseTo(20, 0)
    expect(document.activeElement).toBe(box)
  }
  await userEvent.keyboard('[Space][ArrowRight]')
  await kernel.destroy()
  expect(box.style.transform).toBe('scale(1)')
})

test('bounds clamp against the boxes measured after the page scrolled', async () => {
  tallPage()
  fixture(`
    <div id="bounds" style="position:absolute;left:100px;top:250px;width:300px;height:200px;outline:1px solid">
      <div id="box" style="width:50px;height:50px;background:teal"></div>
    </div>
  `)
  const kernel = await kit()
  const box = byId('box')
  const bounds = byId('bounds')
  kernel.draggable(box, { id: 'box', bounds })

  await input('mouse', 'down', 125, 275)
  await input('mouse', 'move', 140, 290, 2)
  window.scrollBy(0, 120)
  await frames()
  // Scrolling under the still pointer keeps the element under it.
  expect(center(box).y).toBeCloseTo(290, 0)

  await input('mouse', 'move', 790, 590, 6)
  let outer = bounds.getBoundingClientRect()
  let inner = box.getBoundingClientRect()
  expect(inner.right).toBeCloseTo(outer.right, 0)
  expect(inner.bottom).toBeCloseTo(outer.bottom, 0)

  await input('mouse', 'move', 5, 5, 6)
  outer = bounds.getBoundingClientRect()
  inner = box.getBoundingClientRect()
  expect(inner.left).toBeCloseTo(outer.left, 0)
  expect(inner.top).toBeCloseTo(outer.top, 0)
  await input('mouse', 'up', 5, 5)
  expect(box.style.transform).toBe('')
})

/** Document and window listeners added from now on that are still attached. */
function liveListeners() {
  const trackers = [trackListeners(document), trackListeners(window)]
  for (const tracker of trackers) cleanups.push(tracker.restore)
  return () => trackers.flatMap((tracker) => tracker.active())
}

test('destroying the kit mid-drag removes every listener and restores the cursor', async () => {
  const live = liveListeners()
  fixture(
    `<div id="box" style="position:absolute;left:20px;top:20px;width:80px;height:80px;transform:rotate(0deg)"></div>`
  )
  document.body.style.cursor = 'help'
  const kernel = await kit({ plugins: [keyboardSensor()] })
  const box = byId('box')
  const move = vi.fn()
  const end = vi.fn()
  const cancel = vi.fn()
  kernel.draggable(box, {
    id: 'box',
    cursorGrabbing: true,
    dragClass: 'dragging',
    onDragMove: move,
    onDragEnd: end,
    onDragCancel: cancel,
  })

  await input('mouse', 'down', 60, 60)
  await input('mouse', 'move', 200, 100, 4)
  expect(document.body.style.cursor).toBe('grabbing')
  expect(box.classList.contains('dragging')).toBe(true)
  expect(live().length).toBeGreaterThan(2)

  await kernel.destroy()
  expect(cancel).toHaveBeenCalledTimes(1)
  expect(live()).toEqual([])
  expect(document.body.style.cursor).toBe('help')
  expect(box.classList.contains('dragging')).toBe(false)
  expect(box.style.transform).toBe('rotate(0deg)')
  expect(box.style.touchAction).toBe('')
  expect(box.hasAttribute('data-draggable-id')).toBe(false)

  const moves = move.mock.calls.length
  await input('mouse', 'move', 300, 100, 4)
  await input('mouse', 'up', 300, 100)
  expect(move).toHaveBeenCalledTimes(moves)
  expect(end).not.toHaveBeenCalled()
  expect(box.style.transform).toBe('rotate(0deg)')
  expect(document.body.style.cursor).toBe('help')
})

test('destroying the dragged item mid-drag ends the gesture and restores the cursor', async () => {
  const live = liveListeners()
  const ul = list('list', 3)
  const kernel = await kit()
  const before = live()
  const sortable = kernel.sortable(ul, { id: 'list', items: ['0', '1', '2'] })
  kernel.getDraggable('0')!.options.cursorGrabbing = true

  await input('mouse', 'down', 100, 20)
  await input('mouse', 'move', 100, 110, 6)
  expect(document.body.style.cursor).toBe('grabbing')
  // The neighbours moved aside to preview the drop.
  expect((ul.children[1] as HTMLElement).style.transform).not.toBe('')

  sortable.destroy()
  expect(live()).toEqual(before)
  expect(document.body.style.cursor).toBe('')
  expect(kernel.isDragging()).toBe(false)
  for (const child of ul.children) expect((child as HTMLElement).style.transform).toBe('')

  await input('mouse', 'up', 100, 110)
  expect(order(ul)).toEqual(['0', '1', '2'])
})
