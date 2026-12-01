import { CodeBlock } from '@/components/code/CodeBlock'
import { Callout } from '@/components/shared/Callout'
import { TerminalWindow } from '@/components/code/TerminalWindow'

const installCode = 'npm install @oxog/dragkit'

const providerSetup = `import { DragProvider } from '@oxog/dragkit/react'
import type { DragEndEvent, DragStartEvent } from '@oxog/dragkit'
import type { ReactNode } from 'react'

export function App({ children }: { children: ReactNode }) {
  const handleDragStart = (event: DragStartEvent) => {
    console.log('Drag started:', event.draggable.id)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const { draggable, droppable } = event
    if (droppable) {
      console.log(\`Dropped \${draggable.id} onto \${droppable.id}\`)
      // Handle the drop - update your state here
    }
  }

  return (
    <DragProvider
      collisionDetection="pointer" // default; also 'rectangle', 'center', 'closest' or a function
      autoScroll                   // scroll the window and scrollable zones near their edges
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      {children}
    </DragProvider>
  )
}`

const draggableComponent = `import { useDraggable } from '@oxog/dragkit/react'
import { forwardRef, type ReactNode } from 'react'

interface DraggableCardProps {
  id: string
  children: ReactNode
}

export const DraggableCard = forwardRef<HTMLDivElement, DraggableCardProps>(
  ({ id, children }, ref) => {
    const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id })

    // Merge refs if needed
    const mergedRef = (node: HTMLDivElement | null) => {
      setNodeRef(node)
      if (typeof ref === 'function') ref(node)
      else if (ref) ref.current = node
    }

    return (
      <div
        ref={mergedRef}
        {...listeners}
        {...attributes}
        className={\`card \${isDragging ? 'dragging' : ''}\`}
      >
        {children}
      </div>
    )
  }
)`

const overlayExample = `import { DragProvider, DragOverlay, useDragKitContext } from '@oxog/dragkit/react'
import type { ReactNode } from 'react'

export function App({ children }: { children: ReactNode }) {
  return (
    <DragProvider>
      {children}
      <CustomDragOverlay />
    </DragProvider>
  )
}

function CustomDragOverlay() {
  const { activeDraggableId } = useDragKitContext()

  // The overlay follows the dragged element and is rendered into document.body
  return (
    <DragOverlay dropAnimation={{ duration: 200, easing: 'ease-out' }}>
      {activeDraggableId && (
        <div className="drag-preview">
          Dragging: {activeDraggableId}
        </div>
      )}
    </DragOverlay>
  )
}`

const typescriptExample = `import { useDraggable } from '@oxog/dragkit/react'
import type { DragEndEvent } from '@oxog/dragkit'

interface Task {
  id: string
  title: string
  priority: 'low' | 'medium' | 'high'
}

// data is typed as DragData: { type?: string; [key: string]: unknown }
export function TaskCard({ task }: { task: Task }) {
  const { setNodeRef, listeners, attributes } = useDraggable({
    id: task.id,
    data: { type: 'task', priority: task.priority, title: task.title },
  })

  return (
    <div ref={setNodeRef} {...listeners} {...attributes}>
      {task.title}
    </div>
  )
}

// Typed event handler: narrow the data you attached
export function handleDragEnd(event: DragEndEvent) {
  const { draggable, droppable } = event
  if (draggable.data.type !== 'task' || !droppable) return
  const priority = draggable.data.priority as Task['priority']
  console.log(\`\${priority} task \${draggable.id} dropped on \${droppable.id}\`)
}`

const keyboardExample = `// No keyboard dragging, instructions or live announcements
<DragProvider accessibility={false}>
  <YourApp />
</DragProvider>`

export function FrameworksReact() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>React Integration</h1>
      <p className="lead">
        The React adapter (<code>@oxog/dragkit/react</code>) provides{' '}
        <code>DragProvider</code>, the <code>useDraggable</code>,{' '}
        <code>useDroppable</code> and <code>useSortable</code> hooks,{' '}
        <code>SortableContext</code> and <code>DragOverlay</code>. It needs{' '}
        <code>react</code> and <code>react-dom</code>.
      </p>

      <h2>Installation</h2>
      <TerminalWindow command={installCode} />

      <h2>Setting Up the Provider</h2>
      <p>
        Wrap your app (or the relevant section) with <code>DragProvider</code>.
        It creates a kernel for its subtree and tracks the active draggable and
        drop target.
      </p>

      <CodeBlock
        code={providerSetup}
        language="tsx"
        filename="App.tsx"
        showLineNumbers
      />

      <Callout type="info" title="Provider Placement">
        Place the provider as high as needed in your component tree. All
        draggables and droppables must be descendants of the provider. The
        provider creates its kernel asynchronously and renders its children
        once the kernel is ready.
      </Callout>

      <h2>Creating Draggable Components</h2>
      <p>
        Use the <code>useDraggable</code> hook to make any component draggable.
        Here's a reusable pattern with <code>forwardRef</code>:
      </p>

      <CodeBlock
        code={draggableComponent}
        language="tsx"
        filename="DraggableCard.tsx"
        showLineNumbers
      />

      <h2>Drag Overlay</h2>
      <p>
        Use <code>DragOverlay</code> to render a custom preview that follows
        the dragged element:
      </p>

      <CodeBlock
        code={overlayExample}
        language="tsx"
        filename="App.tsx"
        showLineNumbers
      />

      <h2>TypeScript Usage</h2>
      <p>
        All hooks and events are typed. The hooks are not generic: the{' '}
        <code>data</code> you attach is a <code>DragData</code> object, so
        narrow it where you read it. Event types such as{' '}
        <code>DragEndEvent</code> are exported from <code>@oxog/dragkit</code>:
      </p>

      <CodeBlock
        code={typescriptExample}
        language="tsx"
        filename="TaskCard.tsx"
        showLineNumbers
      />

      <h2>Keyboard and Screen Readers</h2>
      <p>
        With the default <code>accessibility</code> setting, focus a draggable
        item and press Space or Enter to pick it up, use the arrow keys to move
        to a drop target, and press Space or Enter again to drop. Escape cancels;
        moving focus away cancels too. Draggables point{' '}
        <code>aria-describedby</code> at hidden instructions, and a polite live
        region announces pick up, hover, drop and cancel. To turn this off:
      </p>

      <CodeBlock
        code={keyboardExample}
        language="tsx"
        filename="App.tsx"
      />

      <h2>Best Practices</h2>
      <ul>
        <li>
          <strong>Memoize handlers</strong> - The provider re-subscribes when
          its callback props change; wrap them in <code>useCallback</code> to
          avoid that on every render
        </li>
        <li>
          <strong>Use <code>data</code></strong> - Attach what the drop handler
          needs (a <code>type</code> for <code>accept</code>, ids, ...) to the
          draggable; it arrives as <code>event.draggable.data</code>
        </li>
      </ul>

      <Callout type="tip" title="Server Rendering">
        DragKit needs the DOM. <code>DragProvider</code> creates its kernel in
        an effect, so it does not run on the server, but it also renders
        nothing until the kernel exists: content inside the provider is not
        part of the server-rendered HTML and appears after hydration.
      </Callout>
    </article>
  )
}
