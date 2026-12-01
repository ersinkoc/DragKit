import { CodeBlock } from '@/components/code/CodeBlock'
import { Callout } from '@/components/shared/Callout'

const kernelExample = `import { createDragKit } from '@oxog/dragkit'

// createDragKit is async: it loads the core plugins before resolving
const kernel = await createDragKit({
  // 'rectangle' (default), 'center', 'pointer', 'closest' or your own function
  collision: 'pointer',

  // 'pointer' = mouse and pen, 'touch' = touch pointers,
  // 'keyboard' loads the keyboard sensor
  sensors: ['pointer', 'touch', 'keyboard']
})

// Register event handlers (each call returns an unsubscribe function)
kernel.on('drag:start', (event) => {
  console.log('Drag started:', event.draggable.id)
})

kernel.on('drag:end', (event) => {
  console.log('Drag ended:', event.draggable.id, 'on', event.droppable?.id ?? 'nothing')
})`

const draggableExample = `// Make an element draggable
const draggable = kernel.draggable(document.getElementById('my-draggable')!, {
  id: 'item-1',
  data: {
    type: 'task',
    priority: 'high'
  },
  // Start dragging only after the pointer moved 5px, so clicks still work
  distance: 5
})

// Later, unregister when done
draggable.destroy()`

const droppableExample = `// Make an element a drop zone
const droppable = kernel.droppable(document.getElementById('drop-zone')!, {
  id: 'zone-1',
  // Only accept 'task' draggables (a type string or an array of types works too)
  accept: (draggable) => draggable.data.type === 'task',
  data: {
    column: 'done'
  },
  overClass: 'is-over',
  onDrop: (event) => {
    console.log(\`\${event.draggable.id} dropped on \${event.droppable.id}\`)
  }
})`

const sortableExample = `// <ul id="todo">
//   <li data-item-id="task-1">Task 1</li>
//   <li data-item-id="task-2">Task 2</li>
//   <li data-item-id="task-3">Task 3</li>
// </ul>
const list = kernel.sortable(document.getElementById('todo')!, {
  id: 'todo-list',
  items: ['task-1', 'task-2', 'task-3'],
  direction: 'vertical',
  // Lists with the same group exchange items (onAdd / onRemove)
  group: 'tasks',
  onSortEnd: (event) => {
    // The DOM order is already updated
    console.log('New order:', event.items)
  }
})

list.getItems() // current order`

const sensorExample = `import { createDragKit } from '@oxog/dragkit'

const kernel = await createDragKit({
  sensors: ['pointer', 'touch', 'keyboard']
})

// On touch screens, require a 200ms press before a drag starts;
// moving the finger earlier aborts the drag
kernel.draggable(document.querySelector<HTMLElement>('.card')!, {
  id: 'card-1',
  delay: 200
})`

export function CoreConcepts() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>Core Concepts</h1>
      <p className="lead">
        Understanding DragKit's architecture will help you build more
        sophisticated drag and drop interfaces.
      </p>

      <h2>The Kernel</h2>
      <p>
        At the heart of DragKit is the <strong>Kernel</strong>. It manages all
        drag state, coordinates between draggables and droppables, and handles
        event dispatching.
      </p>

      <CodeBlock
        code={kernelExample}
        language="typescript"
        filename="kernel.ts"
        showLineNumbers
      />

      <Callout type="info" title="Framework Adapters">
        When using React, Vue, or Svelte, the framework adapters create and
        manage the kernel for you. In React, <code>useDragKit()</code> returns
        it if you need it.
      </Callout>

      <h2>Draggables</h2>
      <p>
        A <strong>Draggable</strong> is any element that can be picked up and
        moved. Each draggable has a unique ID and can carry custom data. While
        it is dragged, DragKit moves the element with a CSS transform.
      </p>

      <CodeBlock
        code={draggableExample}
        language="typescript"
        filename="draggable.ts"
        showLineNumbers
      />

      <h3>Draggable Options</h3>
      <ul>
        <li><code>id</code> - Unique identifier for the draggable</li>
        <li><code>data</code> - Custom data; <code>data.type</code> is matched against a drop zone's <code>accept</code></li>
        <li><code>disabled</code> - Whether dragging is disabled</li>
        <li><code>handle</code> - Selector or element that starts the drag</li>
        <li><code>axis</code> - <code>'x'</code>, <code>'y'</code> or <code>'both'</code></li>
        <li><code>bounds</code> - Keep the item inside <code>'parent'</code>, <code>'window'</code>, an element or a rect</li>
        <li><code>delay</code> / <code>distance</code> - Press time (ms) or movement (px) before a pointer drag starts</li>
        <li><code>dragClass</code> - Class added while the element is dragged</li>
        <li><code>onDragStart</code>, <code>onDragMove</code>, <code>onDragEnd</code>, <code>onDragCancel</code> - Per-item callbacks</li>
      </ul>

      <h2>Droppables</h2>
      <p>
        A <strong>Droppable</strong> is a zone where draggables can be dropped.
        It can filter which draggables it accepts.
      </p>

      <CodeBlock
        code={droppableExample}
        language="typescript"
        filename="droppable.ts"
        showLineNumbers
      />

      <h3>Droppable Options</h3>
      <ul>
        <li><code>id</code> - Unique identifier for the droppable</li>
        <li><code>accept</code> - A type, an array of types (matched against the draggable's <code>data.type</code>) or a function</li>
        <li><code>data</code> - Custom data for the droppable</li>
        <li><code>disabled</code> - Whether dropping is disabled</li>
        <li><code>activeClass</code> / <code>overClass</code> - Classes added while an accepted item is dragged / is over the zone</li>
        <li><code>onDragEnter</code>, <code>onDragOver</code>, <code>onDragLeave</code>, <code>onDrop</code> - Callbacks</li>
      </ul>

      <h2>Sortable Lists</h2>
      <p>
        Without a framework, <code>kernel.sortable()</code> turns a container
        into a sortable list. Its items are the child elements whose{' '}
        <code>data-item-id</code> matches an entry in <code>items</code>.
        Neighbours move aside while dragging; on drop DragKit updates{' '}
        <code>items</code> and the DOM order and emits <code>sort:end</code>.{' '}
        <code>kernel.sortableGrid()</code> does the same for grids (with a{' '}
        <code>columns</code> option).
      </p>

      <CodeBlock
        code={sortableExample}
        language="typescript"
        filename="sortable.ts"
        showLineNumbers
      />

      <h2>Sensors</h2>
      <p>
        <strong>Sensors</strong> detect user input and trigger drag operations.
        Choose them with the <code>sensors</code> option. Activation settings
        such as <code>delay</code> and <code>distance</code> are set per
        draggable.
      </p>

      <CodeBlock
        code={sensorExample}
        language="typescript"
        filename="sensors.ts"
        showLineNumbers
      />

      <h3>Available Sensors</h3>
      <ul>
        <li>
          <strong><code>'pointer'</code></strong> - Mouse and pen input through
          Pointer Events; Escape cancels a drag
        </li>
        <li>
          <strong><code>'touch'</code></strong> - Touch pointers, also handled by
          the pointer sensor
        </li>
        <li>
          <strong><code>'keyboard'</code></strong> - Space/Enter picks an item
          up, arrow keys move it, Space/Enter drops, Escape cancels. Also
          available as <code>keyboardSensor()</code> from{' '}
          <code>@oxog/dragkit/plugins</code>. The React{' '}
          <code>DragProvider</code> enables it by default.
        </li>
      </ul>

      <Callout type="tip" title="Custom Sensors">
        A custom sensor implements the <code>Sensor</code> interface (
        <code>attach</code>, <code>detach</code>, <code>activate</code>, ...)
        and is added with <code>kernel.addSensor(sensor)</code>.
      </Callout>

      <h2>Collision Detection</h2>
      <p>
        Collision detection determines which droppable a draggable is over.
        Set it with the <code>collision</code> option or{' '}
        <code>kernel.setCollisionAlgorithm()</code>:
      </p>

      <ul>
        <li>
          <strong><code>'rectangle'</code></strong> - The first droppable that
          overlaps the dragged element (the kernel default)
        </li>
        <li>
          <strong><code>'center'</code></strong> - The droppable that contains
          the dragged element's center
        </li>
        <li>
          <strong><code>'pointer'</code></strong> - The innermost droppable under
          the pointer (the React <code>DragProvider</code> default)
        </li>
        <li>
          <strong><code>'closest'</code></strong> - The droppable whose center is
          closest to the pointer
        </li>
        <li>
          <strong>A function</strong> -{' '}
          <code>(draggable, droppables) =&gt; droppable | null</code>
        </li>
      </ul>

      <h2>Event System</h2>
      <p>
        DragKit uses a publish-subscribe event system. Subscribe with{' '}
        <code>kernel.on(type, handler)</code>:
      </p>

      <ul>
        <li><code>drag:start</code> - Drag operation begins</li>
        <li><code>drag:move</code> - Draggable is moving</li>
        <li><code>drag:over</code> - The droppable under the item changed (or <code>null</code>)</li>
        <li><code>drag:enter</code> / <code>drag:leave</code> - Entered / left a droppable</li>
        <li><code>drag:end</code> - Item released; <code>droppable</code> is the target or <code>null</code></li>
        <li><code>drag:cancel</code> - Drag cancelled (Escape, window blur)</li>
        <li><code>sort:start</code>, <code>sort:move</code>, <code>sort:end</code>, <code>sort:add</code>, <code>sort:remove</code> - Sortable lists</li>
      </ul>
    </article>
  )
}
