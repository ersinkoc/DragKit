import { CodeBlock } from '@/components/code/CodeBlock'
import { Callout } from '@/components/shared/Callout'
import { TerminalWindow } from '@/components/code/TerminalWindow'

const installCode = 'npm install @oxog/dragkit'

const storeSetup = `<script>
  import { createDragKitStore } from '@oxog/dragkit/svelte'

  // Create the store once (e.g. in your root component), before the
  // actions below are used. It creates the kernel for the whole app.
  const dragkit = createDragKitStore()

  // The store holds the current drag state
  $: if ($dragkit.isDragging) {
    console.log('Currently dragging:', $dragkit.activeId)
  }
</script>`

const actionExample = `<script>
  import { createDragKitStore, draggable, droppable } from '@oxog/dragkit/svelte'

  const dragkit = createDragKitStore()

  $: isDragging = $dragkit.activeId === 'item-1'
  $: isOver = $dragkit.overDroppableId === 'zone-1'
</script>

<!-- Make an element draggable -->
<div
  use:draggable={{ id: 'item-1', data: { type: 'card' } }}
  class:opacity-50={isDragging}
  class="p-4 bg-blue-500 text-white rounded cursor-grab"
>
  Drag me!
</div>

<!-- Create a drop zone that accepts data.type === 'card' -->
<div
  use:droppable={{ id: 'zone-1', accept: ['card'] }}
  class:bg-green-100={isOver}
  class="w-48 h-48 border-2 border-dashed rounded"
>
  {isOver ? 'Drop here!' : 'Drop zone'}
</div>`

const sortableExample = `<script>
  import { createDragKitStore, createSortableStore, sortableItem } from '@oxog/dragkit/svelte'

  createDragKitStore()

  // Holds the order; dropping one item on another moves it to that index
  const list = createSortableStore({
    items: ['Item 1', 'Item 2', 'Item 3', 'Item 4']
  })
</script>

<div class="space-y-2">
  {#each $list.items as item (item)}
    <div
      use:sortableItem={{ id: item }}
      class:opacity-50={$list.activeId === item}
      class="p-3 bg-white border rounded shadow-sm"
    >
      {item}
    </div>
  {/each}
</div>`

const typedExample = `<script lang="ts">
  import { draggable, type DraggableActionOptions } from '@oxog/dragkit/svelte'

  interface Task {
    id: string
    title: string
    priority: 'low' | 'medium' | 'high'
  }

  export let task: Task

  // data is a DragData object: { type?: string; [key: string]: unknown }
  const options: DraggableActionOptions = {
    id: task.id,
    data: {
      type: 'task',
      priority: task.priority
    }
  }
</script>

<div use:draggable={options} class="p-4 border rounded">
  {task.title}
</div>`

const svelteKitExample = `<!-- src/routes/+layout.svelte -->
<script>
  import { browser } from '$app/environment'
  import { createDragKitStore } from '@oxog/dragkit/svelte'

  // The kernel needs the DOM, so create the store in the browser only.
  // Actions never run during server rendering, so pages can use them as usual.
  if (browser) createDragKitStore()
</script>

<slot />`

export function FrameworksSvelte() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>Svelte Integration</h1>
      <p className="lead">
        The Svelte adapter (<code>@oxog/dragkit/svelte</code>) provides
        actions and stores, with TypeScript types.
      </p>

      <h2>Installation</h2>
      <TerminalWindow command={installCode} />

      <h2>Store Setup</h2>
      <p>
        <code>createDragKitStore()</code> creates the kernel and a readable
        store with <code>isDragging</code>, <code>activeId</code>,{' '}
        <code>activeDraggable</code>, <code>activeDroppable</code> and{' '}
        <code>overDroppableId</code>. The actions use the most recently
        created store and register as soon as its kernel is ready.
      </p>

      <CodeBlock
        code={storeSetup}
        language="svelte"
        filename="App.svelte"
        showLineNumbers
      />

      <h2>Using Actions</h2>
      <p>
        DragKit provides Svelte actions for declarative drag and drop. Read the
        drag state from the store; DragKit moves the dragged element itself:
      </p>

      <CodeBlock
        code={actionExample}
        language="svelte"
        filename="DragDemo.svelte"
        showLineNumbers
      />

      <Callout type="info" title="Svelte Actions">
        Actions are the Svelte-native way to add behavior to elements.
        They automatically clean up when the element is removed from the DOM.
      </Callout>

      <h2>Sortable Lists</h2>
      <p>
        Create sortable lists with <code>createSortableStore</code> and the{' '}
        <code>sortableItem</code> action. The store reorders its{' '}
        <code>items</code> on drop and reports <code>activeId</code>,{' '}
        <code>overIndex</code> and <code>isDragging</code>:
      </p>

      <CodeBlock
        code={sortableExample}
        language="svelte"
        filename="SortableList.svelte"
        showLineNumbers
      />

      <h2>TypeScript Support</h2>
      <p>
        All actions and stores are typed:
      </p>

      <CodeBlock
        code={typedExample}
        language="svelte"
        filename="TaskCard.svelte"
        showLineNumbers
      />

      <h2>SvelteKit Usage</h2>
      <p>
        When using SvelteKit, create the store only in the browser:
      </p>

      <CodeBlock
        code={svelteKitExample}
        language="svelte"
        filename="+page.svelte"
        showLineNumbers
      />

      <Callout type="tip" title="Svelte Versions">
        The adapter is built on actions and <code>svelte/store</code>; its
        peer range is <code>svelte</code> 3 or higher, and the test suite runs
        against Svelte 5.
      </Callout>

      <h2>Available Actions</h2>
      <ul>
        <li><code>draggable</code> - Make elements draggable</li>
        <li><code>droppable</code> - Create drop zones</li>
        <li><code>sortableItem</code> - For sortable list items</li>
      </ul>

      <h2>Available Stores</h2>
      <ul>
        <li><code>createDragKitStore</code> / <code>getDragKitStore</code> - Kernel and global drag state</li>
        <li><code>createSortableStore</code> - Manage sortable list state</li>
      </ul>
    </article>
  )
}
