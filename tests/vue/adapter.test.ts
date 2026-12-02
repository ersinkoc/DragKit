/**
 * Vue adapter tests with real Vue components and a real kernel.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, h, nextTick, reactive, ref, type App } from 'vue'
import {
  createDragKitPlugin,
  injectDragKit,
  provideDragKit,
  useDragContext,
  useDraggable,
  useDroppable,
  useSortable,
} from '../../src/adapters/vue'
import { getKernel } from '../../src/adapters/vue/plugin'
import { createDragKit } from '../../src'
import type { Kernel } from '../../src/types'
import { key, layout, pointer } from '../helpers/dom'

let app: App | null = null

afterEach(() => {
  app?.unmount()
  app = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const flush = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0))
    await nextTick()
  }
}

function mount(component: ReturnType<typeof defineComponent>, withPlugin = true): HTMLElement {
  const root = document.createElement('div')
  document.body.appendChild(root)
  app = createApp(component)
  if (withPlugin) app.use(createDragKitPlugin())
  app.mount(root)
  return root
}

const box = (root: HTMLElement, selector: string, left: number, top: number, size = 40) =>
  layout(root.querySelector(selector) as HTMLElement, { left, top, width: size * 2, height: size })

describe('createDragKitPlugin', () => {
  it('provides the kernel once it is ready and exposes $dragkit', async () => {
    let injected: { value: Kernel | null } | null = null
    mount(
      defineComponent({
        setup() {
          injected = injectDragKit()
          return () => h('div')
        },
      })
    )
    expect(injected!.value).toBeNull()
    await flush()
    expect(injected!.value).toBe(app!.config.globalProperties.$dragkit)
    expect(getKernel()).toBe(injected!.value)
  })

  it('destroys the kernel when the app unmounts, even before it is ready', async () => {
    const plugin = createDragKitPlugin()
    const fakeApp = createApp({ render: () => null })
    const ready = plugin.install(fakeApp)
    fakeApp.mount(document.createElement('div'))
    fakeApp.unmount()
    await ready
    expect(fakeApp.config.globalProperties.$dragkit).toBeUndefined()
  })

  it('wraps app.unmount on Vue versions without app.onUnmount', async () => {
    const plugin = createDragKitPlugin()
    const unmount = vi.fn()
    const legacyApp = {
      provide: vi.fn(),
      unmount,
      config: { globalProperties: {} as Record<string, unknown> },
    }
    await plugin.install(legacyApp as unknown as App)
    const kernel = legacyApp.config.globalProperties.$dragkit as Kernel
    const destroy = vi.spyOn(kernel, 'destroy')
    legacyApp.unmount()
    expect(unmount).toHaveBeenCalled()
    expect(destroy).toHaveBeenCalled()
    expect(getKernel()).toBeNull()
  })

  it('warns when no kernel was provided or installed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    let fallback: { value: Kernel | null } | null = null
    mount(
      defineComponent({
        setup() {
          fallback = injectDragKit()
          return () => h('div')
        },
      }),
      false
    )
    expect(fallback!.value).toBeNull()
    expect(warn).toHaveBeenCalled()
  })

  it('provideDragKit supplies a kernel to descendants', async () => {
    const kernel = await createDragKit()
    let injected: Kernel | null = null
    const Child = defineComponent({
      setup() {
        injected = injectDragKit().value
        return () => h('span')
      },
    })
    mount(
      defineComponent({
        setup() {
          provideDragKit(kernel)
          return () => h(Child)
        },
      }),
      false
    )
    expect(injected).toBe(kernel)
    await kernel.destroy()
  })
})

describe('useDraggable / useDroppable', () => {
  function example(options: { disabled: boolean; accept?: string }) {
    let context: ReturnType<typeof useDragContext> | null = null
    const state = reactive(options)
    const Component = defineComponent({
      setup() {
        const drag = useDraggable({
          id: 'item',
          data: { type: 'card' },
          get disabled() {
            return state.disabled
          },
        })
        const drop = useDroppable({
          id: 'zone',
          accept: state.accept,
          get disabled() {
            return state.disabled
          },
        })
        context = useDragContext()
        return () => [
          h(
            'div',
            {
              ref: drag.setNodeRef as any,
              id: 'drag',
              ...drag.attributes.value,
              'data-dragging': String(drag.isDragging.value),
              'data-transform': drag.transform.value ? `${drag.transform.value.x}` : '',
            },
            'drag'
          ),
          h('div', {
            ref: drop.setNodeRef as any,
            id: 'drop',
            'data-over': String(drop.isOver.value),
            'data-can-drop': String(drop.canDrop.value),
            'data-active': drop.active.value?.id ?? '',
          }),
        ]
      },
    })
    return { Component, state, context: () => context! }
  }

  it('tracks dragging, transform, hover and the drag context through a drop', async () => {
    const { Component, context } = example({ disabled: false, accept: 'card' })
    const root = mount(Component)
    await flush()
    const drag = box(root, '#drag', 0, 0)
    box(root, '#drop', 200, 0)
    expect(drag.getAttribute('role')).toBe('button')

    pointer('pointerdown', drag, 10, 10)
    pointer('pointermove', document, 230, 10)
    await nextTick()
    expect(drag.dataset.dragging).toBe('true')
    expect(drag.dataset.transform).toBe('220')
    const drop = root.querySelector('#drop') as HTMLElement
    expect(drop.dataset.over).toBe('true')
    expect(drop.dataset.canDrop).toBe('true')
    expect(drop.dataset.active).toBe('item')
    expect(context().isDragging.value).toBe(true)
    expect(context().activeDraggable.value?.id).toBe('item')
    expect(context().activeDroppable.value?.id).toBe('zone')

    pointer('pointerup', document, 230, 10)
    await nextTick()
    expect(drag.dataset.dragging).toBe('false')
    expect(drop.dataset.over).toBe('false')
    expect(context().isDragging.value).toBe(false)
    expect(context().draggables.value.has('item')).toBe(true)
    expect(context().droppables.value.has('zone')).toBe(true)
  })

  it('reports canDrop false for zones that reject the item', async () => {
    const { Component } = example({ disabled: false, accept: 'image' })
    const root = mount(Component)
    await flush()
    const drag = box(root, '#drag', 0, 0)
    pointer('pointerdown', drag, 10, 10)
    await nextTick()
    expect((root.querySelector('#drop') as HTMLElement).dataset.canDrop).toBe('false')
    key(document.body, 'Escape')
  })

  it('applies the disabled option reactively', async () => {
    const { Component, state } = example({ disabled: false })
    const root = mount(Component)
    await flush()
    const kernel = app!.config.globalProperties.$dragkit as Kernel
    state.disabled = true
    await nextTick()
    expect(kernel.getDraggable('item')!.isDisabled()).toBe(true)
    expect(kernel.getDroppable('zone')!.isDisabled()).toBe(true)
    const drag = box(root, '#drag', 0, 0)
    pointer('pointerdown', drag, 10, 10)
    expect(kernel.isDragging()).toBe(false)
    state.disabled = false
    await nextTick()
    expect(kernel.getDraggable('item')!.isDisabled()).toBe(false)
    expect(kernel.getDroppable('zone')!.isDisabled()).toBe(false)
  })

  it('uses the handle element set with setHandleRef', async () => {
    const Component = defineComponent({
      setup() {
        const drag = useDraggable({ id: 'item' })
        return () =>
          h('div', { ref: drag.setNodeRef as any, id: 'drag' }, [
            h('span', { ref: drag.setHandleRef as any, id: 'grip' }, 'grip'),
            h('span', { id: 'body' }, 'body'),
          ])
      },
    })
    const root = mount(Component)
    await flush()
    const kernel = app!.config.globalProperties.$dragkit as Kernel
    box(root, '#drag', 0, 0)
    pointer('pointerdown', root.querySelector('#body')!, 10, 10)
    expect(kernel.isDragging()).toBe(false)
    pointer('pointerdown', root.querySelector('#grip')!, 10, 10)
    expect(kernel.isDragging()).toBe(true)
    key(document.body, 'Escape')
  })

  it('re-registers when the element changes and unregisters on unmount', async () => {
    const show = ref(true)
    const Component = defineComponent({
      setup() {
        const drag = useDraggable({ id: 'item' })
        return () =>
          show.value
            ? h('div', { ref: drag.setNodeRef as any, id: 'a', key: 'a' })
            : h('p', { ref: drag.setNodeRef as any, id: 'b', key: 'b' })
      },
    })
    const root = mount(Component)
    await flush()
    const kernel = app!.config.globalProperties.$dragkit as Kernel
    expect(kernel.getDraggable('item')!.element.id).toBe('a')
    show.value = false
    await flush()
    expect(kernel.getDraggable('item')!.element.id).toBe('b')
    expect(root.querySelector('#b')!.getAttribute('data-draggable-id')).toBe('item')
    app!.unmount()
    app = null
    expect(kernel.getDraggable('item')).toBeUndefined()
  })

  it('warns instead of failing silently on duplicate ids', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const Twice = defineComponent({
      setup() {
        const a = useDraggable({ id: 'same' })
        const b = useDraggable({ id: 'same' })
        return () => [
          h('div', { ref: a.setNodeRef as any }),
          h('div', { ref: b.setNodeRef as any }),
        ]
      },
    })
    mount(Twice)
    await flush()
    expect(warn).toHaveBeenCalledWith('[dragkit] registration failed:', expect.any(Error))
  })
})

describe('useSortable', () => {
  function list(ids: string[], disabled = ref(false)) {
    const states: Record<string, ReturnType<typeof useSortable>> = {}
    const Row = defineComponent({
      props: { id: { type: String, required: true } },
      setup(props) {
        const sortable = useSortable({
          id: props.id,
          get disabled() {
            return disabled.value
          },
        })
        states[props.id] = sortable
        return () =>
          h(
            'div',
            { ref: sortable.setNodeRef as any, id: props.id, ...sortable.attributes.value },
            props.id
          )
      },
    })
    return {
      Component: defineComponent({
        setup: () => () =>
          h(
            'section',
            ids.map((id) => h(Row, { id, key: id }))
          ),
      }),
      states,
    }
  }

  it('drops onto the hovered item and settles the transition afterwards', async () => {
    const { Component, states } = list(['a', 'b'])
    const root = mount(Component)
    await flush()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const a = box(root, '#a', 0, 0)
      box(root, '#b', 0, 48)
      expect(states.a!.index.value).toBe(0)
      expect(states.b!.index.value).toBe(1)
      const kernel = app!.config.globalProperties.$dragkit as Kernel
      const drops: Array<string | null> = []
      kernel.on('drag:end', (event) => drops.push(event.droppable?.id ?? null))
      pointer('pointerdown', a, 40, 20)
      pointer('pointermove', document, 40, 70)
      expect(states.a!.isDragging.value).toBe(true)
      expect(states.a!.isSorting.value).toBe(true)
      expect(states.a!.transform.value).toEqual({ x: 0, y: 50 })
      pointer('pointerup', document, 40, 70)
      expect(drops).toEqual(['b'])
      expect(states.a!.transition.value).toBe('transform 200ms ease')
      vi.advanceTimersByTime(250)
      expect(states.a!.transition.value).toBeUndefined()
      expect(states.a!.isSorting.value).toBe(false)

      pointer('pointerdown', a, 40, 20)
      key(document.body, 'Escape')
      expect(states.a!.isDragging.value).toBe(false)
      kernel.emit({
        type: 'sort:end',
        sortable: {} as any,
        item: 'a',
        oldIndex: 0,
        newIndex: 0,
        items: [],
        timestamp: 0,
        originalEvent: null,
      })
      expect(states.a!.index.value).toBe(0)
    } finally {
      vi.useRealTimers()
    }
  })

  it('disables both registrations', async () => {
    const disabled = ref(false)
    const { Component, states } = list(['a'], disabled)
    mount(Component)
    await flush()
    const kernel = app!.config.globalProperties.$dragkit as Kernel
    disabled.value = true
    await nextTick()
    expect(states.a!.isDisabled.value).toBe(true)
    expect(kernel.getDraggable('a')!.isDisabled()).toBe(true)
    expect(kernel.getDroppable('a')!.isDisabled()).toBe(true)
    disabled.value = false
    await nextTick()
    expect(kernel.getDraggable('a')!.isDisabled()).toBe(false)
    expect(kernel.getDroppable('a')!.isDisabled()).toBe(false)
  })

  it('does not leave a half registration when the droppable id is taken', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const kernel = await createDragKit()
    kernel.droppable(document.createElement('div'), { id: 'a' })
    const Row = defineComponent({
      setup() {
        const sortable = useSortable({ id: 'a' })
        return () => h('div', { ref: sortable.setNodeRef as any })
      },
    })
    mount(
      defineComponent({
        setup() {
          provideDragKit(kernel)
          return () => h(Row)
        },
      }),
      false
    )
    await flush()
    expect(warn).toHaveBeenCalled()
    expect(kernel.getDraggable('a')).toBeUndefined()
    await kernel.destroy()
  })
})
