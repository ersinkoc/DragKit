/**
 * README examples, verbatim. Every ```typescript / ```tsx block of README.md is
 * reproduced below between `README` markers (the `import` lines are hoisted to the top
 * of this file and point at the package source) and run in the repo's happy-dom
 * environment. Names the examples take for granted (`dnd`, the markup they query) are
 * set up just before each block; elements get fixed layout boxes and drags are
 * dispatched as pointer events (tests/helpers/dom).
 *
 * The ```vue and ```svelte blocks are component files, not TypeScript; their adapters
 * are covered by tests/vue and tests/svelte. The drift guard at the bottom fails when
 * the README changes without this file, and checks that every name a README block
 * imports is exported by the entry it is imported from.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { createDragKit, type DragKitKernel } from '../../src'
import { DragProvider, useDraggable, useDroppable } from '../../src/adapters/react'
import { layout, pointer } from '../helpers/dom'

const kernels: DragKitKernel[] = []

/** `createDragKit` as the README calls it; every kernel is destroyed after the test. */
async function track(dnd: Promise<DragKitKernel>): Promise<DragKitKernel> {
  kernels.push(await dnd)
  return kernels[kernels.length - 1]!
}

/** The real `createDragKit`, tracked: README blocks that create a kernel call this one. */
const tracked: typeof createDragKit = (options) => track(createDragKit(options))

afterEach(async () => {
  cleanup()
  for (const kernel of kernels.splice(0)) await kernel.destroy()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function captureLogs(): unknown[][] {
  const logs: unknown[][] = []
  vi.spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    logs.push(args)
  })
  return logs
}

/** Drag from the centre of `element` to (x, y) and release. */
function drag(element: HTMLElement, x: number, y: number): void {
  const rect = element.getBoundingClientRect()
  const start = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  pointer('pointerdown', element, start.x, start.y)
  pointer('pointermove', document, (start.x + x) / 2, (start.y + y) / 2)
  pointer('pointermove', document, x, y)
  pointer('pointerup', document, x, y)
}

function itemsOf(container: Element): string[] {
  return Array.from(container.querySelectorAll<HTMLElement>(':scope > [data-item-id]')).map(
    (el) => el.dataset.itemId!
  )
}

describe('README examples', () => {
  it('Quick Start: Vanilla', async () => {
    document.body.innerHTML = '<div class="card">Card</div><div class="zone">Zone</div>'
    layout(document.querySelector('.card')!, { left: 0, top: 0, width: 100, height: 40 })
    layout(document.querySelector<HTMLElement>('.zone')!, { left: 200, top: 0, width: 200, height: 200 })
    const logs = captureLogs()
    const run = async () => {
      const createDragKit = tracked
      // README:begin
      // Create DragKit instance
      const dnd = await createDragKit()

      // Make an element draggable
      const draggable = dnd.draggable(document.querySelector('.card')!, {
        id: 'card-1',
        data: { type: 'card' }
      })

      // Create a drop zone
      const droppable = dnd.droppable(document.querySelector('.zone')!, {
        id: 'zone-1',
        accept: ['card'],
        onDrop: (event) => {
          console.log('Dropped:', event.draggable.id)
        }
      })
      // README:end
      return { dnd, draggable, droppable }
    }
    const { draggable, droppable } = await run()
    expect(draggable.id).toBe('card-1')
    expect(droppable.id).toBe('zone-1')
    drag(document.querySelector<HTMLElement>('.card')!, 300, 100)
    expect(logs).toEqual([['Dropped:', 'card-1']])
  })

  it('Quick Start: Sortable List', async () => {
    const dnd = await track(createDragKit())
    // The README's markup
    document.body.innerHTML = `<ul class="list">
  <li data-item-id="task-1">Task 1</li>
  <li data-item-id="task-2">Task 2</li>
  <li data-item-id="task-3">Task 3</li>
</ul>`
    const list = document.querySelector<HTMLElement>('.list')!
    layout(list, { left: 0, top: 0, width: 200, height: 144 })
    list.querySelectorAll<HTMLElement>('li').forEach((li, index) =>
      layout(li, { left: 0, top: index * 48, width: 200, height: 40 })
    )
    const logs = captureLogs()
    // README:begin
    const sortable = dnd.sortable(document.querySelector('.list')!, {
      id: 'todo-list',
      items: ['task-1', 'task-2', 'task-3'],
      direction: 'vertical',
      animation: { duration: 200, easing: 'ease-out' },
      onSortEnd: (event) => {
        console.log('New order:', event.items)
      }
    })
    // README:end
    // "on drop DragKit updates `items`, moves the element in the DOM and calls `onSortEnd`"
    drag(list.querySelector<HTMLElement>('[data-item-id="task-1"]')!, 100, 140)
    expect(logs).toEqual([['New order:', ['task-2', 'task-3', 'task-1']]])
    expect(sortable.getItems()).toEqual(['task-2', 'task-3', 'task-1'])
    expect(itemsOf(list)).toEqual(['task-2', 'task-3', 'task-1'])
  })

  it('Quick Start: Sortable Grid', async () => {
    const dnd = await track(createDragKit())
    document.body.innerHTML = `<div class="grid">${['img-1', 'img-2', 'img-3', 'img-4']
      .map((id) => `<div data-item-id="${id}"></div>`)
      .join('')}</div>`
    const container = document.querySelector<HTMLElement>('.grid')!
    layout(container, { left: 0, top: 0, width: 348, height: 400 })
    container.querySelectorAll<HTMLElement>('[data-item-id]').forEach((cell, index) =>
      layout(cell, { left: (index % 3) * 116, top: Math.floor(index / 3) * 116, width: 100, height: 100 })
    )
    const logs = captureLogs()
    // README:begin
    const grid = dnd.sortableGrid(document.querySelector('.grid')!, {
      id: 'image-grid',
      items: ['img-1', 'img-2', 'img-3', 'img-4'],
      columns: 3,
      gap: 16,
      onSortEnd: (event) => {
        console.log('Grid reordered:', event.items)
      }
    })
    // README:end
    drag(document.querySelector<HTMLElement>('[data-item-id="img-1"]')!, 50, 166)
    expect(logs).toEqual([['Grid reordered:', ['img-2', 'img-3', 'img-4', 'img-1']]])
    expect(grid.getItemPosition('img-1')).toEqual({ row: 1, column: 0 })
  })

  it('React', async () => {
    // README:begin
    function DraggableCard({ id }: { id: string }) {
      const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id })

      return (
        <div
          ref={setNodeRef}
          {...attributes}
          {...listeners}
          style={{ opacity: isDragging ? 0.5 : 1 }}
        >
          Drag me!
        </div>
      )
    }

    function DroppableZone({ id }: { id: string }) {
      const { setNodeRef, isOver } = useDroppable({ id })

      return (
        <div
          ref={setNodeRef}
          style={{ background: isOver ? '#e0f2fe' : 'transparent' }}
        >
          Drop here
        </div>
      )
    }

    function App() {
      return (
        <DragProvider>
          <DraggableCard id="card-1" />
          <DroppableZone id="zone-1" />
        </DragProvider>
      )
    }
    // README:end
    render(<App />)
    // The provider renders its children once its kernel exists
    const card = await screen.findByText('Drag me!')
    const zone = screen.getByText('Drop here')
    await act(async () => {})
    layout(card, { left: 0, top: 0, width: 100, height: 40 })
    layout(zone, { left: 200, top: 0, width: 200, height: 200 })
    expect(card.style.opacity).toBe('1')
    expect(zone.style.background).toBe('transparent')
    act(() => {
      pointer('pointerdown', card, 10, 10)
    })
    act(() => {
      pointer('pointermove', document, 240, 20)
    })
    act(() => {
      pointer('pointermove', document, 260, 40)
    })
    expect(card.style.opacity).toBe('0.5')
    expect(zone.style.background).toBe('#e0f2fe')
    act(() => {
      pointer('pointerup', document, 260, 40)
    })
    expect(card.style.opacity).toBe('1')
    expect(zone.style.background).toBe('transparent')
  })

  it('Collision Algorithms', async () => {
    const run = async () => {
      const createDragKit = tracked
      // README:begin
      const dnd = await createDragKit({
        collision: 'pointer' // or custom function
      })
      // README:end
      return dnd
    }
    const dnd = await run()
    // With 'pointer', a drop needs the pointer inside the zone, not just an overlap
    document.body.innerHTML = '<div class="card"></div><div class="zone"></div>'
    const card = layout(document.querySelector('.card')!, { left: 0, top: 0, width: 100, height: 100 })
    const zone = layout(document.querySelector<HTMLElement>('.zone')!, { left: 150, top: 0, width: 100, height: 100 })
    const onDrop = vi.fn()
    dnd.draggable(card, { id: 'card' })
    dnd.droppable(zone, { id: 'zone', onDrop })
    drag(card, 120, 50) // card overlaps the zone, pointer is outside
    expect(onDrop).not.toHaveBeenCalled()
    drag(card, 200, 50)
    expect(onDrop).toHaveBeenCalledTimes(1)
  })
})

describe('README drift guard', () => {
  const readme = readFileSync(resolve(process.cwd(), 'README.md'), 'utf8')
  const source = readFileSync(resolve(process.cwd(), 'tests/readme/readme-examples.test.tsx'), 'utf8')
  const blocks = [...readme.matchAll(/```(?:typescript|ts|tsx|js|javascript)\n([\s\S]*?)```/g)].map(
    (m) => m[1]!
  )
  /** `import` lines of the package (they are hoisted to the top of this file). */
  const IMPORT = /^import \{[^}]*\} from '(@oxog\/dragkit[^']*)'$/gm
  const normalize = (text: string) => text.replace(IMPORT, '').replace(/\s+/g, ' ').trim()
  /** README blocks that are not code to run, each with the reason (none so far). */
  const FRAGMENTS = new Map<string, string>()
  /** Every README import of the package in a TypeScript block, in order. */
  const README_IMPORTS = [
    "import { createDragKit } from '@oxog/dragkit'",
    "import { DragProvider, useDraggable, useDroppable } from '@oxog/dragkit/react'",
  ]
  const imports = blocks.flatMap((block) => [...block.matchAll(IMPORT)])

  it('every README example is reproduced verbatim in this file', () => {
    const reproduced = [...source.matchAll(/\/\/ README:begin\n([\s\S]*?)\/\/ README:end/g)].map(
      (m) => normalize(m[1]!)
    )
    const code = blocks.map(normalize).filter((text) => text !== '')
    expect(code.filter((text) => FRAGMENTS.has(text))).toEqual([...FRAGMENTS.keys()])
    for (const text of code) {
      if (!FRAGMENTS.has(text)) expect(reproduced, text.slice(0, 60)).toContain(text)
    }
    expect(reproduced).toHaveLength(code.length - FRAGMENTS.size)
  })

  it('README imports of the package are the recorded ones', () => {
    expect(imports.map((m) => m[0])).toEqual(README_IMPORTS)
  })

  it('every name a README block imports is exported by that entry point', async () => {
    const entries: Record<string, Record<string, unknown>> = {
      '@oxog/dragkit': await import('../../src'),
      '@oxog/dragkit/react': await import('../../src/adapters/react'),
    }
    for (const [text, from] of imports) {
      const entry = entries[from!]
      expect(entry, from).toBeDefined()
      for (const name of /\{([^}]*)\}/.exec(text)![1]!.split(',').map((n) => n.trim())) {
        expect(entry, `${name} from ${from}`).toHaveProperty(name)
      }
    }
    // The Vue and Svelte blocks import from their entry points too
    const vue = (await import('../../src/adapters/vue')) as Record<string, unknown>
    expect(vue).toHaveProperty('useDraggable')
    expect(vue).toHaveProperty('useDroppable')
    expect(vue).toHaveProperty('createDragKitPlugin')
    const svelte = (await import('../../src/adapters/svelte')) as Record<string, unknown>
    for (const name of ['createDragKitStore', 'draggable', 'droppable']) {
      expect(svelte).toHaveProperty(name)
    }
  })
})
