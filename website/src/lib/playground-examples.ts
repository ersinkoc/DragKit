// Each example runs in Sandpack against the published @oxog/dragkit package
// (see the dependency pinned in pages/Playground.tsx).

export const playgroundExamples: Record<string, { title: string; code: string }> = {
  'basic-sortable': {
    title: 'Basic Sortable List',
    code: `import { useState } from 'react'
import { arrayMove } from '@oxog/dragkit'
import { DragProvider, SortableContext, useSortable } from '@oxog/dragkit/react'

function SortableItem({ id, children }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: transform ? \`translate3d(\${transform.x}px, \${transform.y}px, 0)\` : undefined,
    transition,
    opacity: isDragging ? 0.6 : 1,
    padding: '16px',
    margin: '8px 0',
    background: 'white',
    borderRadius: '8px',
    border: '1px solid #e5e7eb',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    cursor: 'grab',
  }
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {children}
    </div>
  )
}

export default function App() {
  const [items, setItems] = useState([
    { id: 'learn', content: 'Learn DragKit' },
    { id: 'build', content: 'Build something' },
    { id: 'ship', content: 'Ship it' },
    { id: 'celebrate', content: 'Celebrate' },
  ])

  // Sortable items are drop targets too: event.droppable is the item you dropped on.
  function handleDragEnd(event) {
    const activeId = event.draggable.id
    const overId = event.droppable?.id
    if (!overId || overId === activeId) return
    setItems((current) => {
      const from = current.findIndex((item) => item.id === activeId)
      const to = current.findIndex((item) => item.id === overId)
      return from === -1 || to === -1 ? current : arrayMove(current, from, to)
    })
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif' }}>
      <h2 style={{ marginBottom: '8px', color: '#1f2937' }}>Sortable List</h2>
      <p style={{ marginBottom: '16px', color: '#6b7280', fontSize: '14px' }}>
        Drag items to reorder them, or focus one and press Space, the arrow keys and Space again.
      </p>
      <DragProvider onDragEnd={handleDragEnd}>
        <SortableContext id="list" items={items.map((item) => item.id)}>
          {items.map((item) => (
            <SortableItem key={item.id} id={item.id}>{item.content}</SortableItem>
          ))}
        </SortableContext>
      </DragProvider>
      <pre style={{ fontSize: '12px', color: '#6b7280' }}>{JSON.stringify(items.map((item) => item.id))}</pre>
    </div>
  )
}`,
  },
  'kanban-board': {
    title: 'Kanban Board',
    code: `import { useState } from 'react'
import { arrayMove } from '@oxog/dragkit'
import { DragProvider, SortableContext, useDroppable, useSortable } from '@oxog/dragkit/react'

const titles = { todo: 'To Do', doing: 'In Progress', done: 'Done' }
const colors = { todo: '#ef4444', doing: '#f59e0b', done: '#22c55e' }

function Task({ id, content }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: transform ? \`translate3d(\${transform.x}px, \${transform.y}px, 0)\` : undefined,
    transition,
    opacity: isDragging ? 0.6 : 1,
    padding: '12px',
    marginBottom: '8px',
    background: 'white',
    borderRadius: '6px',
    border: '1px solid #e5e7eb',
    cursor: 'grab',
    fontSize: '14px',
  }
  return <div ref={setNodeRef} style={style} {...attributes} {...listeners}>{content}</div>
}

function Column({ id, tasks }) {
  // The column is a drop target as well, so cards can be dropped into an empty column.
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{
        flex: 1,
        minWidth: '160px',
        minHeight: '160px',
        padding: '12px',
        borderRadius: '8px',
        background: isOver ? '#e0f2fe' : '#f9fafb',
        transition: 'background 0.2s',
      }}
    >
      <h3 style={{ margin: '0 0 12px 0', fontSize: '14px', fontWeight: 600, color: colors[id] }}>
        {titles[id]} ({tasks.length})
      </h3>
      <SortableContext id={id} items={tasks.map((task) => task.id)}>
        {tasks.map((task) => <Task key={task.id} id={task.id} content={task.content} />)}
      </SortableContext>
    </div>
  )
}

export default function App() {
  const [columns, setColumns] = useState({
    todo: [
      { id: 'research', content: 'Research competitors' },
      { id: 'wireframes', content: 'Design wireframes' },
    ],
    doing: [{ id: 'prototype', content: 'Build prototype' }],
    done: [
      { id: 'setup', content: 'Set up project' },
      { id: 'repo', content: 'Create repo' },
    ],
  })

  function handleDragEnd(event) {
    const activeId = event.draggable.id
    const overId = event.droppable?.id
    if (!overId || overId === activeId) return

    setColumns((current) => {
      const columnOf = (id) => Object.keys(current).find((key) => current[key].some((task) => task.id === id))
      const from = columnOf(activeId)
      const to = overId in current ? overId : columnOf(overId)
      if (!from || !to) return current

      const fromIndex = current[from].findIndex((task) => task.id === activeId)
      if (from === to) {
        const toIndex = current[to].findIndex((task) => task.id === overId)
        if (toIndex === -1) return current
        return { ...current, [to]: arrayMove(current[to], fromIndex, toIndex) }
      }

      // Dropped on a card of another column: insert before it. Dropped on the column: append.
      const task = current[from][fromIndex]
      const target = [...current[to]]
      const toIndex = target.findIndex((item) => item.id === overId)
      target.splice(toIndex === -1 ? target.length : toIndex, 0, task)
      return { ...current, [from]: current[from].filter((item) => item.id !== activeId), [to]: target }
    })
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif' }}>
      <h2 style={{ marginBottom: '16px', color: '#1f2937' }}>Kanban Board</h2>
      <DragProvider onDragEnd={handleDragEnd}>
        <div style={{ display: 'flex', gap: '12px' }}>
          {Object.keys(columns).map((id) => <Column key={id} id={id} tasks={columns[id]} />)}
        </div>
      </DragProvider>
    </div>
  )
}`,
  },
  'grid-layout': {
    title: 'Grid Layout',
    code: `import { useState } from 'react'
import { arrayMove } from '@oxog/dragkit'
import { DragProvider, SortableContext, useSortable } from '@oxog/dragkit/react'

const colors = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899']

function Tile({ id, color }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id })
  const style = {
    transform: transform ? \`translate3d(\${transform.x}px, \${transform.y}px, 0)\` : undefined,
    transition,
    opacity: isDragging ? 0.6 : 1,
    background: color,
    borderRadius: '12px',
    aspectRatio: '1',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'grab',
    color: 'white',
    fontWeight: 'bold',
    fontSize: '24px',
  }
  return <div ref={setNodeRef} style={style} {...attributes} {...listeners}>{id}</div>
}

export default function App() {
  const [tiles, setTiles] = useState(colors.map((color, i) => ({ id: String(i + 1), color })))

  function handleDragEnd(event) {
    const activeId = event.draggable.id
    const overId = event.droppable?.id
    if (!overId || overId === activeId) return
    setTiles((current) => {
      const from = current.findIndex((tile) => tile.id === activeId)
      const to = current.findIndex((tile) => tile.id === overId)
      return from === -1 || to === -1 ? current : arrayMove(current, from, to)
    })
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif' }}>
      <h2 style={{ marginBottom: '8px', color: '#1f2937' }}>Grid Layout</h2>
      <p style={{ marginBottom: '16px', color: '#6b7280', fontSize: '14px' }}>Drag tiles to rearrange</p>
      <DragProvider onDragEnd={handleDragEnd}>
        <SortableContext id="grid" items={tiles.map((tile) => tile.id)} strategy="grid">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px', maxWidth: '300px' }}>
            {tiles.map((tile) => <Tile key={tile.id} id={tile.id} color={tile.color} />)}
          </div>
        </SortableContext>
      </DragProvider>
    </div>
  )
}`,
  },
  'nested-containers': {
    title: 'Nested Drop Zones',
    code: `import { useState } from 'react'
import { DragProvider, useDraggable, useDroppable } from '@oxog/dragkit/react'

function Item({ id }) {
  // DragKit moves the element while it is dragged; no transform style needed.
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id })
  const style = {
    opacity: isDragging ? 0.6 : 1,
    padding: '8px 12px',
    background: '#3b82f6',
    color: 'white',
    borderRadius: '6px',
    cursor: 'grab',
    display: 'inline-block',
    margin: '4px',
    fontSize: '14px',
  }
  return <div ref={setNodeRef} style={style} {...attributes} {...listeners}>{id}</div>
}

function Zone({ id, label, children }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div
      ref={setNodeRef}
      style={{
        padding: '16px',
        minHeight: '80px',
        background: isOver ? '#dbeafe' : '#f3f4f6',
        border: \`2px dashed \${isOver ? '#3b82f6' : '#d1d5db'}\`,
        borderRadius: '8px',
        transition: 'all 0.2s',
      }}
    >
      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '8px' }}>{label}</div>
      {children}
    </div>
  )
}

export default function App() {
  // Where each item lives: 'start', 'outer' or 'inner'.
  const [location, setLocation] = useState({ 'Item A': 'start', 'Item B': 'start', 'Item C': 'start' })
  const itemsIn = (zone) =>
    Object.keys(location).filter((id) => location[id] === zone).map((id) => <Item key={id} id={id} />)

  // The provider's default 'pointer' collision picks the innermost zone under the pointer.
  function handleDragEnd(event) {
    const zone = event.droppable?.id
    if (zone) setLocation((current) => ({ ...current, [event.draggable.id]: zone }))
  }

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui, sans-serif' }}>
      <h2 style={{ marginBottom: '8px', color: '#1f2937' }}>Nested Drop Zones</h2>
      <p style={{ marginBottom: '16px', color: '#6b7280', fontSize: '14px' }}>
        Drop items into the outer zone or the zone nested inside it
      </p>
      <DragProvider onDragEnd={handleDragEnd}>
        <div style={{ minHeight: '48px', marginBottom: '16px' }}>{itemsIn('start')}</div>
        <Zone id="outer" label="Outer zone">
          {itemsIn('outer')}
          <div style={{ marginTop: '12px' }}>
            <Zone id="inner" label="Inner zone">{itemsIn('inner')}</Zone>
          </div>
        </Zone>
      </DragProvider>
    </div>
  )
}`,
  },
}
