import { motion } from 'framer-motion'
import { IDEWindow } from '@/components/code/IDEWindow'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const basicExample = `import { DragProvider, useDraggable, useDroppable } from '@oxog/dragkit/react'
import type { ReactNode } from 'react'

function DraggableItem({ id, children }: { id: string; children: ReactNode }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id })

  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      style={{ opacity: isDragging ? 0.5 : 1 }}
    >
      {children}
    </div>
  )
}

function DroppableZone({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      style={{ background: isOver ? '#e0f2fe' : 'transparent' }}
    >
      {children}
    </div>
  )
}

export function App() {
  return (
    <DragProvider onDragEnd={(event) => console.log(event.draggable.id, '->', event.droppable?.id)}>
      <DraggableItem id="item-1">Drag me!</DraggableItem>
      <DroppableZone id="drop-zone">Drop here</DroppableZone>
    </DragProvider>
  )
}`

const sortableExample = `import { useState } from 'react'
import { arrayMove, type DragEndEvent } from '@oxog/dragkit'
import { DragProvider, SortableContext, useSortable } from '@oxog/dragkit/react'

function SortableItem({ id }: { id: string }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  const style = {
    transform: transform
      ? \`translate3d(\${transform.x}px, \${transform.y}px, 0)\`
      : undefined,
    transition,
    opacity: isDragging ? 0.5 : 1,
  }

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes}>
      {id}
    </div>
  )
}

export function SortableList() {
  const [items, setItems] = useState(['a', 'b', 'c'])

  // Each item is also a drop target: event.droppable is the item dropped on
  const handleDragEnd = ({ draggable, droppable }: DragEndEvent) => {
    if (!droppable || droppable.id === draggable.id) return
    setItems((items) =>
      arrayMove(items, items.indexOf(draggable.id), items.indexOf(droppable.id))
    )
  }

  return (
    <DragProvider onDragEnd={handleDragEnd}>
      <SortableContext id="letters" items={items}>
        {items.map((id) => (
          <SortableItem key={id} id={id} />
        ))}
      </SortableContext>
    </DragProvider>
  )
}`

const advancedExample = `import { useState } from 'react'
import {
  DragProvider,
  DragOverlay,
  useDraggable,
  useDroppable,
} from '@oxog/dragkit/react'

function Card({ id }: { id: string }) {
  const { setNodeRef, attributes, listeners } = useDraggable({
    id,
    data: { type: 'card' },
  })
  return <div ref={setNodeRef} {...attributes} {...listeners}>{id}</div>
}

function Bin() {
  // Only draggables with data.type === 'card' can be dropped here
  const { setNodeRef, isOver } = useDroppable({ id: 'bin', accept: 'card' })
  return <div ref={setNodeRef}>{isOver ? 'Release to delete' : 'Bin'}</div>
}

export function App() {
  const [cards, setCards] = useState(['card-1', 'card-2', 'card-3'])
  const [activeId, setActiveId] = useState<string | null>(null)

  return (
    <DragProvider
      collisionDetection="rectangle"
      autoScroll
      onDragStart={(event) => setActiveId(event.draggable.id)}
      onDragCancel={() => setActiveId(null)}
      onDragEnd={(event) => {
        if (event.droppable?.id === 'bin') {
          setCards((cards) => cards.filter((id) => id !== event.draggable.id))
        }
        setActiveId(null)
      }}
    >
      {cards.map((id) => <Card key={id} id={id} />)}
      <Bin />

      <DragOverlay>
        {activeId ? <div className="preview">Moving {activeId}</div> : null}
      </DragOverlay>
    </DragProvider>
  )
}`

export function CodePreview() {
  return (
    <section className="py-20 md:py-32">
      <div className="container">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-4xl font-bold mb-4"
          >
            Simple Yet Powerful API
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg text-muted-foreground max-w-2xl mx-auto"
          >
            Get started in minutes with our intuitive hooks and components.
          </motion.p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="max-w-4xl mx-auto"
        >
          <Tabs defaultValue="basic" className="w-full">
            <TabsList className="grid w-full grid-cols-3 mb-6">
              <TabsTrigger value="basic">Basic</TabsTrigger>
              <TabsTrigger value="sortable">Sortable</TabsTrigger>
              <TabsTrigger value="advanced">Advanced</TabsTrigger>
            </TabsList>
            <TabsContent value="basic">
              <IDEWindow
                filename="App.tsx"
                code={basicExample}
                language="tsx"
              />
            </TabsContent>
            <TabsContent value="sortable">
              <IDEWindow
                filename="SortableList.tsx"
                code={sortableExample}
                language="tsx"
              />
            </TabsContent>
            <TabsContent value="advanced">
              <IDEWindow
                filename="AdvancedExample.tsx"
                code={advancedExample}
                language="tsx"
              />
            </TabsContent>
          </Tabs>
        </motion.div>
      </div>
    </section>
  )
}
