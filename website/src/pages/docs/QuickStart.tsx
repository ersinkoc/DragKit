import { Link } from 'react-router-dom'
import { CodeBlock } from '@/components/code/CodeBlock'
import { Callout } from '@/components/shared/Callout'

const basicExample = `import { DragProvider, useDraggable, useDroppable } from '@oxog/dragkit/react'

export function App() {
  return (
    <DragProvider>
      <div className="flex gap-8 p-8">
        <DraggableItem />
        <DropZone />
      </div>
    </DragProvider>
  )
}

function DraggableItem() {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: 'item-1',
    data: { type: 'card', label: 'Drag me!' }
  })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={\`p-4 bg-blue-500 text-white rounded-lg cursor-grab
        \${isDragging ? 'opacity-50 scale-105' : ''}\`}
    >
      Drag me!
    </div>
  )
}

function DropZone() {
  const { setNodeRef, isOver } = useDroppable({
    id: 'drop-zone',
    accept: ['card']
  })

  return (
    <div
      ref={setNodeRef}
      className={\`w-48 h-48 border-2 border-dashed rounded-lg flex items-center justify-center
        \${isOver ? 'border-green-500 bg-green-50' : 'border-gray-300'}\`}
    >
      {isOver ? 'Release to drop!' : 'Drop here'}
    </div>
  )
}`

const eventsExample = `import { DragProvider } from '@oxog/dragkit/react'
import type { DragEndEvent, DragStartEvent } from '@oxog/dragkit'
import type { ReactNode } from 'react'

export function App({ children }: { children: ReactNode }) {
  const handleDragStart = (event: DragStartEvent) => {
    console.log('Started dragging:', event.draggable.id)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { draggable, droppable } = event
    if (droppable) {
      console.log(\`Dropped \${draggable.id} on \${droppable.id}\`)
    }
  }

  return (
    <DragProvider
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={(event) => console.log('Cancelled:', event.reason)}
    >
      {children /* your draggables and droppables */}
    </DragProvider>
  )
}`

const sortableExample = `import { useState } from 'react'
import { arrayMove, type DragEndEvent } from '@oxog/dragkit'
import { DragProvider, useSortable, SortableContext } from '@oxog/dragkit/react'

export function SortableList() {
  const [items, setItems] = useState(['Item 1', 'Item 2', 'Item 3'])

  // Sortable items are drop targets too: droppable is the item you dropped on
  const handleDragEnd = ({ draggable, droppable }: DragEndEvent) => {
    if (!droppable || droppable.id === draggable.id) return
    setItems((items) => {
      const oldIndex = items.indexOf(draggable.id)
      const newIndex = items.indexOf(droppable.id)
      return arrayMove(items, oldIndex, newIndex)
    })
  }

  return (
    <DragProvider onDragEnd={handleDragEnd}>
      <SortableContext id="my-list" items={items}>
        {items.map((item) => (
          <SortableItem key={item} id={item} />
        ))}
      </SortableContext>
    </DragProvider>
  )
}

function SortableItem({ id }: { id: string }) {
  const { setNodeRef, listeners, attributes, isDragging, transform, transition } =
    useSortable({ id })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{
        // Neighbours of the dragged item receive a transform to make room
        transform: transform ? \`translate3d(\${transform.x}px, \${transform.y}px, 0)\` : undefined,
        transition,
      }}
      className={\`p-3 bg-white border rounded shadow-sm
        \${isDragging ? 'opacity-50' : ''}\`}
    >
      {id}
    </div>
  )
}`

export function QuickStart() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>Quick Start</h1>
      <p className="lead">
        The basics with the React adapter: draggable items, drop zones, drag
        events and a sortable list.
      </p>

      <h2>Basic Drag and Drop</h2>
      <p>
        The simplest way to get started is with a draggable item and a drop zone.
        Wrap your app with <code>DragProvider</code>, then use the hooks.
      </p>

      <CodeBlock
        code={basicExample}
        language="tsx"
        filename="App.tsx"
        showLineNumbers
      />

      <Callout type="info" title="TypeScript Support">
        All hooks and components are fully typed. Your IDE will provide
        autocomplete and type checking out of the box.
      </Callout>

      <h2>Handling Events</h2>
      <p>
        <code>DragProvider</code> accepts callbacks for the drag lifecycle:
      </p>

      <ul>
        <li><code>onDragStart</code> - When dragging begins</li>
        <li><code>onDragMove</code> - During drag movement</li>
        <li><code>onDragEnd</code> - When the item is released; <code>event.droppable</code> is the drop target or <code>null</code></li>
        <li><code>onDragCancel</code> - When the drag is cancelled (Escape, window blur)</li>
      </ul>

      <CodeBlock
        code={eventsExample}
        language="tsx"
        filename="App.tsx"
        showLineNumbers
      />

      <h2>Sortable Lists</h2>
      <p>
        Creating sortable lists is simple with <code>useSortable</code> and{' '}
        <code>SortableContext</code>:
      </p>

      <CodeBlock
        code={sortableExample}
        language="tsx"
        filename="SortableList.tsx"
        showLineNumbers
      />

      <Callout type="tip" title="Who reorders the list?">
        In React, <code>useSortable</code> moves the neighbours aside while you
        drag; your <code>onDragEnd</code> handler commits the new order. The{' '}
        <Link to="/playground">Playground</Link> has runnable lists, a grid and a
        Kanban board.
      </Callout>

      <h2>What's Next?</h2>
      <p>Now that you understand the basics, explore more advanced topics:</p>

      <ul>
        <li><Link to="/docs/concepts">Core Concepts</Link> - The kernel, sensors, collision detection and vanilla sortable lists</li>
        <li><Link to="/docs/hooks">Hooks Reference</Link> - Options and return values of the React hooks</li>
        <li><Link to="/docs/react">React</Link> - <code>DragOverlay</code>, keyboard dragging and TypeScript</li>
        <li><Link to="/examples">Examples</Link> - Runnable demos</li>
      </ul>
    </article>
  )
}
