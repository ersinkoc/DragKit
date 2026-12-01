import { motion } from 'framer-motion'
import {
  Zap,
  Shield,
  Accessibility,
  Layers,
  Smartphone,
  Code2,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

const features = [
  {
    icon: Zap,
    title: 'Zero Dependencies',
    description:
      'No runtime dependencies. Core, plugins and each framework adapter are separate entry points; optional plugins are imported only if you use them.',
  },
  {
    icon: Shield,
    title: 'Type-Safe',
    description:
      'Written in TypeScript and ships its own type definitions for every entry point.',
  },
  {
    icon: Accessibility,
    title: 'Accessible',
    description:
      'Keyboard dragging (Space/Enter, arrow keys, Escape), screen reader instructions and live announcements, on by default in the React adapter.',
  },
  {
    icon: Layers,
    title: 'Flexible Architecture',
    description:
      'A micro-kernel with plugins: sortable lists and grids, nested trees, multi-drag, snapping, constraints and auto-scroll.',
  },
  {
    icon: Smartphone,
    title: 'Touch Support',
    description:
      'Mouse, pen and touch through Pointer Events, with an optional press delay or move distance before a drag starts.',
  },
  {
    icon: Code2,
    title: 'Framework Adapters',
    description:
      'React hooks and components, Vue composables and Svelte actions and stores, or the kernel directly in vanilla JS.',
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

export function Features() {
  return (
    <section className="py-20 md:py-32 bg-muted/30">
      <div className="container">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-4xl font-bold mb-4"
          >
            Built for Modern Development
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-lg text-muted-foreground max-w-2xl mx-auto"
          >
            Drag and drop, sortable lists and grids for React, Vue, Svelte or
            plain DOM.
          </motion.p>
        </div>

        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
        >
          {features.map((feature) => (
            <motion.div key={feature.title} variants={itemVariants}>
              <Card className="h-full bg-background/50 backdrop-blur-sm hover:bg-background/80 transition-colors">
                <CardHeader>
                  <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl">{feature.title}</CardTitle>
                  <CardDescription className="text-base">
                    {feature.description}
                  </CardDescription>
                </CardHeader>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
