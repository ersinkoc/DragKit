import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, GripVertical, Layout, Grid3X3, Columns } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

const examples = [
  {
    id: 'basic-sortable',
    title: 'Basic Sortable List',
    description:
      'A vertical list built with useSortable and SortableContext. Reorder it with the pointer or the keyboard.',
    icon: GripVertical,
    tags: ['sortable', 'vertical'],
  },
  {
    id: 'kanban-board',
    title: 'Kanban Board',
    description:
      'Three columns: move cards within a column, onto a card in another column, or into an empty column.',
    icon: Columns,
    tags: ['sortable', 'multi-container'],
  },
  {
    id: 'grid-layout',
    title: 'Grid Layout',
    description:
      'A three-column grid of tiles reordered with the grid sorting strategy.',
    icon: Grid3X3,
    tags: ['grid', 'sortable'],
  },
  {
    id: 'nested-containers',
    title: 'Nested Drop Zones',
    description:
      'A drop zone inside another drop zone. The default pointer collision picks the innermost zone under the pointer.',
    icon: Layout,
    tags: ['nested', 'droppable'],
  },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
}

export function Examples() {
  return (
    <div className="container py-12">
      <div className="max-w-3xl mb-12">
        <h1 className="text-4xl font-bold mb-4">Examples</h1>
        <p className="text-lg text-muted-foreground">
          Runnable examples built with the React adapter. Each one opens in the
          Playground, which loads the published <code>@oxog/dragkit</code>{' '}
          package from npm, so you can edit the code and try it.
        </p>
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid gap-6 md:grid-cols-2"
      >
        {examples.map((example) => (
          <motion.div key={example.id} variants={itemVariants}>
            <Card className="h-full hover:border-primary/50 transition-colors group">
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 mb-4">
                    <example.icon className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {example.tags.map((tag) => (
                      <span
                        key={tag}
                        className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <CardTitle className="text-xl group-hover:text-primary transition-colors">
                  {example.title}
                </CardTitle>
                <CardDescription className="text-base">
                  {example.description}
                </CardDescription>
                <div className="pt-4">
                  <Button variant="ghost" size="sm" asChild className="p-0">
                    <Link to={`/playground?example=${example.id}`}>
                      Try in Playground
                      <ArrowRight className="ml-2 h-4 w-4 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </Button>
                </div>
              </CardHeader>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <div className="mt-16 text-center">
        <p className="text-muted-foreground mb-4">
          Want to try DragKit interactively?
        </p>
        <Button size="lg" asChild>
          <Link to="/playground">
            Open Playground
            <ArrowRight className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  )
}
