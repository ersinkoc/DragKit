/**
 * React adapter regression tests against a real kernel.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { StrictMode, useState } from 'react'
import {
  DragOverlay,
  DragProvider,
  SortableContext,
  useDragKit,
  useDraggable,
  useDroppable,
  useSortable,
} from '../../src/adapters/react'
import type { Kernel } from '../../src/types'
import { key, layout, pointer, trackListeners } from '../helpers/dom'

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

let kernel: Kernel | null = null
function CaptureKernel() {
  kernel = useDragKit()
  return null
}

function Card({ id = 'card' }: { id?: string }) {
  const { setNodeRef, attributes, listeners } = useDraggable({ id, data: { type: 'card' } })
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} data-testid={id}>
      {id}
    </div>
  )
}

function Zone({ id = 'zone' }: { id?: string }) {
  // Inline options create new objects on every render, as in the README.
  const { setNodeRef, isOver } = useDroppable({ id, accept: ['card'] })
  return (
    <div ref={setNodeRef} data-testid={id} data-over={String(isOver)}>
      {id}
    </div>
  )
}

function App() {
  const [show] = useState(true)
  return show ? (
    <DragProvider>
      <CaptureKernel />
      <Card />
      <Zone />
    </DragProvider>
  ) : null
}

async function ready(): Promise<Kernel> {
  await waitFor(() => expect(kernel).not.toBeNull())
  await act(async () => {})
  return kernel!
}

describe('React adapter', () => {
  it('keeps a droppable registered across re-renders, so hovering does not re-enter it', async () => {
    kernel = null
    render(
      <DragProvider>
        <CaptureKernel />
        <Card />
        <Zone />
      </DragProvider>
    )
    const k = await ready()
    layout(screen.getByTestId('card'), { left: 0, top: 0, width: 100, height: 40 })
    layout(screen.getByTestId('zone'), { left: 200, top: 0, width: 100, height: 100 })
    let enters = 0
    let leaves = 0
    k.on('drag:enter', () => enters++)
    k.on('drag:leave', () => leaves++)
    act(() => {
      pointer('pointerdown', screen.getByTestId('card'), 10, 10)
    })
    act(() => {
      pointer('pointermove', document, 240, 20)
    })
    act(() => {
      pointer('pointermove', document, 250, 30)
    })
    act(() => {
      pointer('pointermove', document, 260, 40)
    })
    expect(screen.getByTestId('zone').dataset.over).toBe('true')
    expect(enters).toBe(1)
    expect(leaves).toBe(0)
    act(() => {
      pointer('pointerup', document, 260, 40)
    })
  })

  it('positions DragOverlay at the dragged element plus the pointer delta', async () => {
    kernel = null
    render(
      <DragProvider>
        <CaptureKernel />
        <Card />
        <DragOverlay dropAnimation={null}>
          <span>preview</span>
        </DragOverlay>
      </DragProvider>
    )
    await ready()
    layout(screen.getByTestId('card'), { left: 30, top: 40, width: 100, height: 40 })
    act(() => {
      pointer('pointerdown', screen.getByTestId('card'), 50, 50)
    })
    act(() => {
      pointer('pointermove', document, 100, 50)
    })
    const overlay = screen.getByText('preview').parentElement as HTMLElement
    expect(overlay.style.transform).toBe('translate3d(80px, 40px, 0)')
    act(() => {
      pointer('pointerup', document, 100, 50)
    })
  })

  it('keeps DragOverlay under a still pointer while the page scrolls', async () => {
    kernel = null
    render(
      <DragProvider>
        <CaptureKernel />
        <Card />
        <DragOverlay dropAnimation={null}>
          <span>preview</span>
        </DragOverlay>
      </DragProvider>
    )
    await ready()
    const card = screen.getByTestId('card')
    let scrollY = 0
    const painted = layout(card, {
      left: 30,
      top: 40,
      width: 100,
      height: 40,
    }).getBoundingClientRect
    card.getBoundingClientRect = () => {
      const rect = painted()
      return new DOMRect(rect.left, rect.top - scrollY, rect.width, rect.height)
    }
    act(() => {
      pointer('pointerdown', card, 50, 50)
    })
    act(() => {
      pointer('pointermove', document, 100, 50)
    })
    act(() => {
      scrollY = 200
      document.dispatchEvent(new Event('scroll'))
    })
    const overlay = screen.getByText('preview').parentElement as HTMLElement
    expect(overlay.style.transform).toBe('translate3d(80px, 40px, 0)')
    // The card itself follows the scroll so it stays under the pointer.
    expect(card.getBoundingClientRect().top).toBe(40)
    act(() => {
      pointer('pointerup', document, 100, 50)
    })
  })

  it('does not let the previous drop animation wipe the next drag', async () => {
    kernel = null
    render(
      <DragProvider>
        <CaptureKernel />
        <Card />
        <DragOverlay dropAnimation={{ duration: 50, easing: 'ease' }}>
          <span>preview</span>
        </DragOverlay>
      </DragProvider>
    )
    await ready()
    const card = layout(screen.getByTestId('card'), { left: 0, top: 0, width: 100, height: 40 })
    act(() => {
      pointer('pointerdown', card, 10, 10)
    })
    act(() => {
      pointer('pointermove', document, 20, 10)
    })
    act(() => {
      pointer('pointerup', document, 20, 10)
    })
    act(() => {
      pointer('pointerdown', card, 10, 10)
    })
    act(() => {
      pointer('pointermove', document, 30, 10)
    })
    await act(() => new Promise((resolve) => setTimeout(resolve, 120)))
    const overlay = screen.getByText('preview').parentElement as HTMLElement
    expect(overlay.style.transform).toBe('translate3d(20px, 0px, 0)')
    act(() => {
      pointer('pointerup', document, 30, 10)
    })
  })

  it('shifts list items by the dragged item height and gap, not a fixed 100px', async () => {
    kernel = null
    function Row({ id }: { id: string }) {
      const { setNodeRef, attributes, listeners, transform } = useSortable({ id })
      return (
        <div
          ref={setNodeRef}
          {...attributes}
          {...listeners}
          data-testid={id}
          data-shift={transform ? `${transform.x},${transform.y}` : ''}
        >
          {id}
        </div>
      )
    }
    render(
      <DragProvider>
        <CaptureKernel />
        <SortableContext id="list" items={['a', 'b', 'c']}>
          <Row id="a" />
          <Row id="b" />
          <Row id="c" />
        </SortableContext>
      </DragProvider>
    )
    await ready()
    ;['a', 'b', 'c'].forEach((id, index) =>
      layout(screen.getByTestId(id), { left: 0, top: index * 48, width: 200, height: 40 })
    )
    act(() => {
      pointer('pointerdown', screen.getByTestId('a'), 100, 20)
    })
    act(() => {
      pointer('pointermove', document, 100, 70)
    })
    expect(screen.getByTestId('b').dataset.shift).toBe('0,-48')
    act(() => {
      pointer('pointerup', document, 100, 70)
    })
  })

  it('points aria-describedby at rendered instructions and announces keyboard drags', async () => {
    kernel = null
    render(
      <DragProvider>
        <CaptureKernel />
        <Card />
        <Zone />
      </DragProvider>
    )
    await ready()
    const card = layout(screen.getByTestId('card'), { left: 0, top: 0, width: 100, height: 40 })
    layout(screen.getByTestId('zone'), { left: 200, top: 0, width: 100, height: 100 })
    const describedBy = card.getAttribute('aria-describedby')!
    const instructions = document.getElementById(describedBy)
    expect(instructions?.textContent).toMatch(/space|enter/i)
    card.focus()
    act(() => {
      key(card, 'Space')
    })
    const live = document.querySelector('[aria-live]')!
    expect(live.textContent).toMatch(/picked up/i)
    act(() => {
      key(card, 'ArrowRight')
    })
    expect(live.textContent).toMatch(/zone/i)
    act(() => {
      key(card, 'Escape')
    })
  })

  it('registers auto-scroll when the autoScroll prop is set', async () => {
    kernel = null
    render(
      <DragProvider autoScroll>
        <CaptureKernel />
      </DragProvider>
    )
    const k = await ready()
    expect(k.listPlugins().map((plugin) => plugin.name)).toContain('auto-scroll')
  })

  it('cleans up document listeners and live regions after StrictMode unmount, including mid-drag', async () => {
    const tracker = trackListeners(document)
    try {
      kernel = null
      const view = render(
        <StrictMode>
          <App />
        </StrictMode>
      )
      await ready()
      const card = layout(screen.getByTestId('card'), { left: 0, top: 0, width: 100, height: 40 })
      act(() => {
        pointer('pointerdown', card, 10, 10)
      })
      act(() => {
        pointer('pointermove', document, 60, 10)
      })
      expect(kernel!.isDragging()).toBe(true)
      view.unmount()
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20))
      })
      expect(tracker.active()).toEqual([])
      expect(document.querySelectorAll('[aria-live]')).toHaveLength(0)
    } finally {
      tracker.restore()
    }
  })
})
