import { CodeBlock } from '@/components/code/CodeBlock'
import { Callout } from '@/components/shared/Callout'
import { TerminalWindow } from '@/components/code/TerminalWindow'

const installCode = 'npm install @oxog/dragkit'

const pluginSetup = `// main.ts
import { createApp } from 'vue'
import { createDragKitPlugin } from '@oxog/dragkit/vue'
import App from './App.vue'

const app = createApp(App)
// Options are the kernel options: collision, sensors, autoScroll, plugins, ...
app.use(createDragKitPlugin({ collision: 'pointer' }))
app.mount('#app')`

const composableExample = `<script setup lang="ts">
import { useDraggable, useDroppable } from '@oxog/dragkit/vue'

// Make an element draggable
const { setNodeRef: setDraggableRef, isDragging } = useDraggable({
  id: 'item-1',
  data: { type: 'card' }
})

// Create a drop zone that accepts draggables with data.type === 'card'
const { setNodeRef: setDroppableRef, isOver } = useDroppable({
  id: 'zone-1',
  accept: ['card']
})
</script>

<template>
  <div>
    <div
      :ref="(el) => setDraggableRef(el as HTMLElement | null)"
      :class="{ 'opacity-50': isDragging }"
      class="p-4 bg-blue-500 text-white rounded cursor-grab"
    >
      Drag me!
    </div>

    <div
      :ref="(el) => setDroppableRef(el as HTMLElement | null)"
      :class="{ 'bg-green-100': isOver }"
      class="w-48 h-48 border-2 border-dashed rounded"
    >
      {{ isOver ? 'Drop here!' : 'Drop zone' }}
    </div>
  </div>
</template>`

const eventsExample = `<script setup lang="ts">
import { watch } from 'vue'
import { useDragContext } from '@oxog/dragkit/vue'

const { kernel, isDragging, activeDraggable } = useDragContext()

// The kernel is created asynchronously: subscribe once it exists
watch(kernel, (current, _previous, onCleanup) => {
  if (!current) return
  const unsubscribe = current.on('drag:end', ({ draggable, droppable }) => {
    if (droppable) {
      console.log(\`Dropped \${draggable.id} onto \${droppable.id}\`)
    }
  })
  onCleanup(unsubscribe)
}, { immediate: true })
</script>

<template>
  <div v-if="isDragging" class="fixed top-4 right-4 p-2 bg-yellow-100 rounded">
    Dragging: {{ activeDraggable?.id }}
  </div>
</template>`

const sortableListExample = `<script setup lang="ts">
import { ref, watch } from 'vue'
import { arrayMove } from '@oxog/dragkit'
import { useDragContext } from '@oxog/dragkit/vue'
import SortableItem from './SortableItem.vue'

const items = ref(['Item 1', 'Item 2', 'Item 3', 'Item 4'])
const { kernel } = useDragContext()

// Sortable items are drop targets too: droppable is the item dropped on
watch(kernel, (current, _previous, onCleanup) => {
  if (!current) return
  onCleanup(current.on('drag:end', ({ draggable, droppable }) => {
    const from = items.value.indexOf(draggable.id)
    const to = droppable ? items.value.indexOf(droppable.id) : -1
    if (from !== -1 && to !== -1 && from !== to) {
      items.value = arrayMove(items.value, from, to)
    }
  }))
}, { immediate: true })
</script>

<template>
  <div class="space-y-2">
    <SortableItem v-for="item in items" :key="item" :id="item" />
  </div>
</template>`

const sortableItemExample = `<script setup lang="ts">
import { useSortable } from '@oxog/dragkit/vue'

const props = defineProps<{ id: string }>()
const { setNodeRef, attributes, isDragging } = useSortable({ id: props.id })
</script>

<template>
  <div
    :ref="(el) => setNodeRef(el as HTMLElement | null)"
    v-bind="attributes"
    :class="{ 'opacity-50': isDragging }"
    class="p-3 bg-white border rounded shadow-sm"
  >
    {{ props.id }}
  </div>
</template>`

const typedExample = `<script setup lang="ts">
import { useDraggable } from '@oxog/dragkit/vue'

interface Task {
  id: string
  title: string
  priority: 'low' | 'medium' | 'high'
}

const props = defineProps<{ task: Task }>()

// data is a DragData object: { type?: string; [key: string]: unknown }
const { setNodeRef, isDragging } = useDraggable({
  id: props.task.id,
  data: {
    type: 'task',
    priority: props.task.priority
  }
})
</script>

<template>
  <div
    :ref="(el) => setNodeRef(el as HTMLElement | null)"
    :class="{ 'opacity-50': isDragging }"
  >
    {{ props.task.title }}
  </div>
</template>`

export function FrameworksVue() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>Vue Integration</h1>
      <p className="lead">
        The Vue adapter (<code>@oxog/dragkit/vue</code>) provides a plugin and
        Composition API composables for Vue 3.
      </p>

      <h2>Installation</h2>
      <TerminalWindow command={installCode} />

      <h2>Plugin Setup</h2>
      <p>
        Register the plugin before mounting. The kernel is created
        asynchronously; composables register their elements as soon as it is
        ready, and the kernel is destroyed on <code>app.unmount()</code>.
      </p>

      <CodeBlock
        code={pluginSetup}
        language="typescript"
        filename="main.ts"
        showLineNumbers
      />

      <h2>Using Composables</h2>
      <p>
        Bind <code>setNodeRef</code> with a function ref. DragKit moves the
        element itself while it is dragged:
      </p>

      <CodeBlock
        code={composableExample}
        language="vue"
        filename="DragDemo.vue"
        showLineNumbers
      />

      <Callout type="info" title="Reactivity">
        State such as <code>isDragging</code>, <code>isOver</code>,{' '}
        <code>canDrop</code> and <code>transform</code> is returned as refs
        that update when the drag state changes.
      </Callout>

      <h2>Handling Events</h2>
      <p>
        <code>useDragContext</code> returns the kernel (a ref) plus{' '}
        <code>isDragging</code>, <code>activeDraggable</code> and{' '}
        <code>activeDroppable</code>. Listen to kernel events once the kernel
        is available:
      </p>

      <CodeBlock
        code={eventsExample}
        language="vue"
        filename="DragStatus.vue"
        showLineNumbers
      />

      <h2>Sortable Lists</h2>
      <p>
        <code>useSortable</code> registers each item as both draggable and drop
        target. Reorder your array on <code>drag:end</code>, where{' '}
        <code>droppable</code> is the item that was dropped on:
      </p>

      <CodeBlock
        code={sortableListExample}
        language="vue"
        filename="SortableList.vue"
        showLineNumbers
      />

      <CodeBlock
        code={sortableItemExample}
        language="vue"
        filename="SortableItem.vue"
        showLineNumbers
      />

      <h2>TypeScript Support</h2>
      <p>
        All composables are typed. They are not generic: <code>data</code> is a{' '}
        <code>DragData</code> object (exported from <code>@oxog/dragkit</code>
        along with the event types).
      </p>

      <CodeBlock
        code={typedExample}
        language="vue"
        filename="TaskCard.vue"
        showLineNumbers
      />

      <h2>Available Composables</h2>
      <ul>
        <li><code>useDraggable</code> - Make elements draggable</li>
        <li><code>useDroppable</code> - Create drop zones</li>
        <li><code>useSortable</code> - For sortable list items</li>
        <li><code>useDragContext</code> - Access the kernel and global drag state</li>
        <li><code>createDragKitPlugin</code>, <code>provideDragKit</code>, <code>injectDragKit</code> - Install or provide a kernel</li>
      </ul>

      <Callout type="tip" title="Server Rendering">
        The kernel needs the DOM. With SSR (e.g. Nuxt), install the plugin on
        the client only.
      </Callout>
    </article>
  )
}
