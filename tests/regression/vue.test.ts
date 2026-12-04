/**
 * Vue adapter regression tests with a real Vue app and a real kernel.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, type App } from 'vue'
import {
  createDragKitPlugin,
  useDraggable,
  useDroppable,
  useSortable,
} from '../../src/adapters/vue'
import { key, layout, pointer, trackListeners } from '../helpers/dom'

let app: App | null = null

afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
})

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

/** Mount like the README: app.use(createDragKitPlugin()) then app.mount(). */
function mount(component: ReturnType<typeof defineComponent>): HTMLElement {
  const root = document.createElement('div')
  document.body.appendChild(root)
  app = createApp(component)
  app.use(createDragKitPlugin())
  app.mount(root)
  return root
}

const Example = defineComponent({
  setup() {
    const drag = useDraggable({ id: 'item-1' })
    const drop = useDroppable({ id: 'zone-1' })
    return () => [
      h(
        'div',
        { ref: drag.setNodeRef as any, id: 'drag', 'data-dragging': String(drag.isDragging.value) },
        'Drag me!'
      ),
      h(
        'div',
        { ref: drop.setNodeRef as any, id: 'drop', 'data-over': String(drop.isOver.value) },
        'Drop here'
      ),
    ]
  },
})

describe('Vue adapter', () => {
  it('runs the README example: composables work after app.use(createDragKitPlugin())', async () => {
    const root = mount(Example)
    await flush()
    const dragEl = layout(root.querySelector('#drag') as HTMLElement, {
      left: 0,
      top: 0,
      width: 100,
      height: 40,
    })
    layout(root.querySelector('#drop') as HTMLElement, {
      left: 200,
      top: 0,
      width: 100,
      height: 100,
    })
    expect(dragEl.getAttribute('data-draggable-id')).toBe('item-1')

    pointer('pointerdown', dragEl, 10, 10)
    pointer('pointermove', document, 250, 50)
    await nextTick()
    expect(dragEl.dataset.dragging).toBe('true')
    expect((root.querySelector('#drop') as HTMLElement).dataset.over).toBe('true')
    pointer('pointerup', document, 250, 50)
    await nextTick()
    expect(dragEl.dataset.dragging).toBe('false')
    expect((root.querySelector('#drop') as HTMLElement).dataset.over).toBe('false')
  })

  it('resets isDragging and isOver when a drag is cancelled', async () => {
    const root = mount(Example)
    await flush()
    const dragEl = layout(root.querySelector('#drag') as HTMLElement, {
      left: 0,
      top: 0,
      width: 100,
      height: 40,
    })
    layout(root.querySelector('#drop') as HTMLElement, {
      left: 200,
      top: 0,
      width: 100,
      height: 100,
    })
    pointer('pointerdown', dragEl, 10, 10)
    pointer('pointermove', document, 250, 50)
    key(document.body, 'Escape')
    await nextTick()
    expect(dragEl.dataset.dragging).toBe('false')
    expect((root.querySelector('#drop') as HTMLElement).dataset.over).toBe('false')
  })

  it('makes sortable items drop targets for each other', async () => {
    const drops: Array<string | null> = []
    const Row = defineComponent({
      props: { id: { type: String, required: true } },
      setup(props) {
        const sortable = useSortable({ id: props.id })
        return () => h('div', { ref: sortable.setNodeRef as any, id: props.id }, props.id)
      },
    })
    const List = defineComponent({
      setup() {
        return () => ['a', 'b'].map((id) => h(Row, { id, key: id }))
      },
    })
    const root = mount(List)
    await flush()
    const a = layout(root.querySelector('#a') as HTMLElement, {
      left: 0,
      top: 0,
      width: 100,
      height: 40,
    })
    layout(root.querySelector('#b') as HTMLElement, { left: 0, top: 48, width: 100, height: 40 })
    const kernel = app!.config.globalProperties.$dragkit
    kernel.on('drag:end', (event: any) => drops.push(event.droppable?.id ?? null))
    pointer('pointerdown', a, 50, 20)
    pointer('pointermove', document, 50, 70)
    pointer('pointerup', document, 50, 70)
    expect(drops).toEqual(['b'])
  })

  it('removes kernel listeners when the app is unmounted', async () => {
    const tracker = trackListeners(document)
    try {
      mount(Example)
      await flush()
      app!.unmount()
      app = null
      await flush()
      expect(tracker.active()).toEqual([])
    } finally {
      tracker.restore()
    }
  })
})

// F9: a plugin whose uninstall fails left an unhandled rejection behind app.unmount()
describe('Vue app unmount with a failing plugin uninstall', () => {
  it('reports the error with console.error instead of an unhandled rejection', async () => {
    const rejections: unknown[] = []
    const onRejection = (reason: unknown) => rejections.push(reason)
    process.on('unhandledRejection', onRejection)
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const error = new Error('uninstall failed')
      const root = document.createElement('div')
      document.body.appendChild(root)
      const failingApp = createApp(defineComponent({ render: () => h('div') }))
      failingApp.use(
        createDragKitPlugin({
          plugins: [
            {
              name: 'failing-uninstall',
              type: 'optional',
              version: '1.0.0',
              install() {},
              uninstall() {
                throw error
              },
            },
          ],
        })
      )
      failingApp.mount(root)
      await flush()
      failingApp.unmount()
      await flush()

      expect(errorSpy).toHaveBeenCalledWith('[dragkit] destroy failed:', error)
      expect(rejections).toEqual([])
    } finally {
      errorSpy.mockRestore()
      process.off('unhandledRejection', onRejection)
    }
  })
})
