import { Link } from 'react-router-dom'
import { CodeBlock } from '@/components/code/CodeBlock'
import { Callout } from '@/components/shared/Callout'

const useDraggableExample = `import { useDraggable } from '@oxog/dragkit/react'
import type { ReactNode } from 'react'

export function DraggableCard({ id, children }: { id: string; children: ReactNode }) {
  const {
    setNodeRef,    // Ref to attach to the element
    listeners,     // Event handlers to spread on the element
    attributes,    // role, tabIndex and ARIA attributes
    isDragging,    // Whether this item is being dragged
    transform,     // Offset from the start position while dragging
  } = useDraggable({
    id,                    // Required: unique identifier
    data: { type: 'card' }, // Optional: custom data
    disabled: false,       // Optional: disable dragging
  })

  // DragKit moves the element itself while dragging; use transform
  // for anything else that should follow the item
  const style = {
    opacity: isDragging ? 0.5 : 1,
    boxShadow: transform ? '0 8px 16px rgba(0, 0, 0, 0.2)' : undefined,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
    >
      {children}
    </div>
  )
}`

const useDroppableExample = `import { useDroppable } from '@oxog/dragkit/react'
import type { ReactNode } from 'react'

export function DropZone({ id, children }: { id: string; children: ReactNode }) {
  const {
    setNodeRef,    // Ref to attach to the element
    isOver,        // Whether an accepted draggable is over this zone
  } = useDroppable({
    id,                          // Required: unique identifier
    accept: ['card', 'task'],    // Optional: accepted types
    disabled: false,             // Optional: disable dropping
    data: { column: 'todo' },    // Optional: custom data
  })

  return (
    <div
      ref={setNodeRef}
      className={isOver ? 'bg-blue-100' : 'bg-gray-50'}
    >
      {children}
      {isOver && <div className="text-sm">Drop here!</div>}
    </div>
  )
}`

const useSortableExample = `import { useSortable, SortableContext } from '@oxog/dragkit/react'

function SortableItem({ id }: { id: string }) {
  const {
    setNodeRef,
    listeners,
    attributes,
    isDragging,
    transform,
    transition,    // CSS transition for items making room
    index,         // Current index in the list
  } = useSortable({ id })

  const style = {
    transform: transform
      ? \`translate3d(\${transform.x}px, \${transform.y}px, 0)\`
      : undefined,
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
    >
      Item {id} (position {index + 1})
    </div>
  )
}

// Render inside a DragProvider; reorder \`items\` in its onDragEnd
export function SortableList({ items }: { items: string[] }) {
  return (
    <SortableContext id="list" items={items} strategy="vertical">
      {items.map((id) => (
        <SortableItem key={id} id={id} />
      ))}
    </SortableContext>
  )
}`

const useDragKitContextExample = `import { useDragKitContext } from '@oxog/dragkit/react'

export function DragStatus() {
  const {
    kernel,              // The DragKit kernel
    activeDraggableId,   // Id of the item being dragged, or null
    activeDroppableId,   // Id of the drop target under it, or null
  } = useDragKitContext()

  return (
    <div className="p-4 bg-gray-100 rounded">
      <p>Dragging: {activeDraggableId ? 'Yes' : 'No'}</p>
      {activeDraggableId && <p>Active: {activeDraggableId}</p>}
      {activeDroppableId && <p>Over: {activeDroppableId}</p>}
      <p>Registered drop zones: {kernel?.getDroppables().size}</p>
    </div>
  )
}`

export function HooksReference() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>Hooks Reference</h1>
      <p className="lead">
        Complete API reference for all DragKit React hooks. Each hook is
        designed to be composable and type-safe.
      </p>

      <h2 id="usedraggable">useDraggable</h2>
      <p>
        Makes an element draggable. Returns refs, listeners, and state for
        managing drag behavior.
      </p>

      <CodeBlock
        code={useDraggableExample}
        language="tsx"
        filename="DraggableCard.tsx"
        showLineNumbers
      />

      <h3>Options</h3>
      <div className="not-prose my-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Option</th>
              <th className="text-left py-2">Type</th>
              <th className="text-left py-2">Description</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">id</td>
              <td className="py-2 font-mono text-xs">string</td>
              <td className="py-2">Unique identifier (required)</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">data</td>
              <td className="py-2 font-mono text-xs">object</td>
              <td className="py-2">Custom data to attach</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">disabled</td>
              <td className="py-2 font-mono text-xs">boolean</td>
              <td className="py-2">Disable dragging</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">handle</td>
              <td className="py-2 font-mono text-xs">string</td>
              <td className="py-2">CSS selector for drag handle</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">axis</td>
              <td className="py-2 font-mono text-xs">'x' | 'y' | 'both'</td>
              <td className="py-2">Restrict movement to one axis</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h2 id="usedroppable">useDroppable</h2>
      <p>
        Designates an element as a drop zone. Tracks when draggables are
        hovering over it.
      </p>

      <CodeBlock
        code={useDroppableExample}
        language="tsx"
        filename="DropZone.tsx"
        showLineNumbers
      />

      <h3>Options</h3>
      <div className="not-prose my-4">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b">
              <th className="text-left py-2">Option</th>
              <th className="text-left py-2">Type</th>
              <th className="text-left py-2">Description</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">id</td>
              <td className="py-2 font-mono text-xs">string</td>
              <td className="py-2">Unique identifier (required)</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">accept</td>
              <td className="py-2 font-mono text-xs">string | string[] | function</td>
              <td className="py-2">Accepted <code>data.type</code> values, or a filter function</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">disabled</td>
              <td className="py-2 font-mono text-xs">boolean</td>
              <td className="py-2">Disable dropping</td>
            </tr>
            <tr className="border-b">
              <td className="py-2 font-mono text-xs">data</td>
              <td className="py-2 font-mono text-xs">object</td>
              <td className="py-2">Custom data for the zone</td>
            </tr>
          </tbody>
        </table>
      </div>

      <Callout type="tip" title="Accept Function">
        The <code>accept</code> option can be a function for complex filtering:
        <code className="block mt-2">accept: (draggable) =&gt; draggable.data.priority === 'high'</code>
        A string or array is compared with the draggable's <code>data.type</code>;
        a draggable without a <code>type</code> is then rejected.
      </Callout>

      <h2 id="usesortable">useSortable</h2>
      <p>
        Registers an item as both draggable and droppable, inside a{' '}
        <code>SortableContext</code> (props: <code>id</code>,{' '}
        <code>items</code>, <code>strategy</code> of <code>'vertical'</code>,{' '}
        <code>'horizontal'</code> or <code>'grid'</code>). While an item is
        dragged, the items between it and the hovered item get a{' '}
        <code>transform</code> that makes room. The hook does not change your
        array: reorder it in <code>DragProvider</code>'s{' '}
        <code>onDragEnd</code>, where <code>event.droppable.id</code> is the
        item that was dropped on (see the{' '}
        <Link to="/docs/quick-start">Quick Start</Link>).
      </p>

      <CodeBlock
        code={useSortableExample}
        language="tsx"
        filename="SortableList.tsx"
        showLineNumbers
      />

      <h2 id="usedragkitcontext">useDragKitContext</h2>
      <p>
        Read the provider's drag state from any component inside{' '}
        <code>DragProvider</code>. Useful for custom drag indicators or
        overlays. <code>useDragKit()</code> returns just the kernel. Both throw
        outside a <code>DragProvider</code>.
      </p>

      <CodeBlock
        code={useDragKitContextExample}
        language="tsx"
        filename="DragStatus.tsx"
        showLineNumbers
      />
    </article>
  )
}
