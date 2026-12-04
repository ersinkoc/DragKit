# DragKit

<div align="center">

**Zero-dependency drag & drop toolkit with micro-kernel plugin architecture**

[![npm version](https://img.shields.io/npm/v/@oxog/dragkit.svg?style=flat-square)](https://www.npmjs.com/package/@oxog/dragkit)
[![license](https://img.shields.io/npm/l/@oxog/dragkit.svg?style=flat-square)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue?style=flat-square)](https://www.typescriptlang.org/)

[Documentation](https://dragkit.oxog.dev) • [Getting Started](https://dragkit.oxog.dev/docs/getting-started) • [Examples](https://dragkit.oxog.dev/examples) • [Playground](https://dragkit.oxog.dev/playground)

</div>

---

## Features

- 🎯 **Drag & Drop** - Draggable elements and drop zones
- 📋 **Sortable** - Vertical and horizontal lists
- 🔲 **Grid** - Sortable grids with columns
- 🌳 **Nested** - Tree and nested lists (plugin)
- 👆 **Touch** - Touch, pen and mouse through Pointer Events
- ⌨️ **Keyboard** - Accessible keyboard navigation (plugin)
- 🎨 **Customizable** - Animations, constraints, collision detection
- 🔌 **Zero Dependencies** - No runtime dependencies
- ⚡ **Small** - About 9 KB gzipped core; plugins and adapters are separate entry points
- 🏗️ **Micro-Kernel** - Plugin-based architecture
- 🔒 **Type-Safe** - Full TypeScript support
- ⚛️ **Framework Adapters** - React, Vue, Svelte 

## Installation

```bash
npm install @oxog/dragkit
```

```bash
yarn add @oxog/dragkit
```

```bash
pnpm add @oxog/dragkit
```

```bash
bun add @oxog/dragkit
```

## Quick Start

### Vanilla TypeScript / JavaScript

The element lookups end in `!` (TypeScript's non-null assertion); drop it in plain JavaScript.

```typescript
import { createDragKit } from '@oxog/dragkit'

// Create DragKit instance
const dnd = await createDragKit()

// Make an element draggable
const draggable = dnd.draggable(document.querySelector('.card')!, {
  id: 'card-1',
  data: { type: 'card' }
})

// Create a drop zone
const droppable = dnd.droppable(document.querySelector('.zone')!, {
  id: 'zone-1',
  accept: ['card'],
  onDrop: (event) => {
    console.log('Dropped:', event.draggable.id)
  }
})
```

### Sortable List

Each item is an element inside the container whose `data-item-id` matches its
entry in `items`. Dragging an item moves its neighbours aside; on drop DragKit
updates `items`, moves the element in the DOM and calls `onSortEnd`.

```html
<ul class="list">
  <li data-item-id="task-1">Task 1</li>
  <li data-item-id="task-2">Task 2</li>
  <li data-item-id="task-3">Task 3</li>
</ul>
```

```typescript
const sortable = dnd.sortable(document.querySelector('.list')!, {
  id: 'todo-list',
  items: ['task-1', 'task-2', 'task-3'],
  direction: 'vertical',
  animation: { duration: 200, easing: 'ease-out' },
  onSortEnd: (event) => {
    console.log('New order:', event.items)
  }
})
```

Lists with the same `group` name exchange items (`onRemove` / `onAdd`), and
nested lists sort independently.

### Sortable Grid

```typescript
const grid = dnd.sortableGrid(document.querySelector('.grid')!, {
  id: 'image-grid',
  items: ['img-1', 'img-2', 'img-3', 'img-4'],
  columns: 3,
  gap: 16,
  onSortEnd: (event) => {
    console.log('Grid reordered:', event.items)
  }
})
```

## React

Install both React peer packages, `react` and `react-dom`, for the React adapter.

```tsx
import { DragProvider, useDraggable, useDroppable } from '@oxog/dragkit/react'

function DraggableCard({ id }: { id: string }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id })

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ opacity: isDragging ? 0.5 : 1 }}
    >
      Drag me!
    </div>
  )
}

function DroppableZone({ id }: { id: string }) {
  const { setNodeRef, isOver } = useDroppable({ id })

  return (
    <div
      ref={setNodeRef}
      style={{ background: isOver ? '#e0f2fe' : 'transparent' }}
    >
      Drop here
    </div>
  )
}

function App() {
  return (
    <DragProvider>
      <DraggableCard id="card-1" />
      <DroppableZone id="zone-1" />
    </DragProvider>
  )
}
```

`DragProvider` also accepts `autoScroll` (`true` or auto-scroll options) and `accessibility`.

With the default `accessibility` setting, focus a draggable item or its configured
handle. Press Space or Enter to pick it up, use the arrows to choose a visible
drop target, then press Space or Enter again to drop. Escape cancels the gesture.
The arrow keys use element positions, including targets in nested lists and grids.
The item retains focus during the gesture; moving focus away cancels it. Draggables
are described by hidden instructions (`aria-describedby`) and a polite live region
announces pick up, hover, drop and cancel.

## Vue

Install the plugin once: `app.use(createDragKitPlugin())` before `app.mount()`.

```vue
<script setup>
import { useDraggable, useDroppable } from '@oxog/dragkit/vue'

const { setNodeRef: dragRef, isDragging } = useDraggable({ id: 'item-1' })
const { setNodeRef: dropRef, isOver } = useDroppable({ id: 'zone-1' })
</script>

<template>
  <div :ref="dragRef" :style="{ opacity: isDragging ? 0.5 : 1 }">
    Drag me!
  </div>
  <div :ref="dropRef" :style="{ background: isOver ? '#e0f2fe' : 'transparent' }">
    Drop here
  </div>
</template>
```

## Svelte

Create the store once (for example in your root component) before using the actions.

```svelte
<script>
  import { createDragKitStore, draggable, droppable } from '@oxog/dragkit/svelte'

  const dragkit = createDragKitStore()
</script>

<div use:draggable={{ id: 'item-1' }}>
  Drag me!
</div>

<div use:droppable={{ id: 'zone-1' }}>
  Drop here
</div>
```

## Core Plugins

DragKit includes 6 core plugins that are always loaded:

1. **drag-manager** - Draggable element lifecycle and state
2. **drop-manager** - Droppable zone management
3. **sortable-engine** - List and grid sorting logic
4. **pointer-sensor** - Mouse, pen and touch input (Pointer Events), Escape cancels
5. **touch-sensor** - No-op kept for compatibility; touch goes through the pointer sensor
6. **collision-detector** - Hit testing algorithms

## Optional Plugins

Additional plugins can be imported separately:

- **keyboard-sensor** - Keyboard dragging (Space/Enter, arrows, Escape) with live announcements
- **auto-scroll** - Auto-scroll when dragging near edges
- **multi-drag** - Multiple item selection and dragging
- **nested-sortable** - Depth, indentation and collapsing for trees (reorder each level with `sortable`)
- **snap-grid** - Snap to grid during drag
- **constraints** - Axis locking and bounds
- **drag-devtools** - Visual debugging panel

## API Reference

### createDragKit(options?)

Creates a new DragKit instance.

**Options:**
- `sensors` - Input sources (default: `['pointer', 'touch']`); `'pointer'` is mouse and pen, `'touch'` is touch pointers, add `'keyboard'` for keyboard dragging
- `collision` - Collision algorithm (default: `'rectangle'`)
- `autoScroll` - Load the auto-scroll plugin; `true` or auto-scroll options (default: `false`)
- `accessibility` - Used by the React `DragProvider` (default: `true`); in the core, use `sensors`
- `animation` - Transition for sortable items making room (default: `{ duration: 200, easing: 'ease-out' }`)
- `plugins` - Array of additional plugins

**Returns:** `Promise<DragKitKernel>`

### kernel.draggable(element, options)

Make an element draggable.

**Options:**
- `id` (required) - Unique identifier
- `data` - Custom data to attach
- `handle` - Drag handle selector or element
- `disabled` - Disable dragging
- `axis` - Lock to axis ('x' | 'y' | 'both')
- `bounds` - Keep the item inside `'parent'`, `'window'`, `'body'`, an element or a rect
- `distance` - Pixels the pointer must move before a drag starts (plain clicks stay clicks)
- `delay` - Milliseconds the pointer must be held before a drag starts
- `dragClass` - Class added while dragging
- `cursorGrabbing` - Show a `grabbing` cursor while dragging
- `onDragStart`, `onDragMove`, `onDragEnd`, `onDragCancel` - Event callbacks

A click that follows a drag which moved the item is suppressed, so dragging a
link or button does not activate it.

### kernel.droppable(element, options)

Create a drop zone.

**Options:**
- `id` (required) - Unique identifier
- `accept` - Accepted draggable types
- `disabled` - Disable drop zone
- `data` - Custom data
- `activeClass` - CSS class while a compatible item is dragged
- `overClass` - CSS class when item is over
- `onDragEnter`, `onDragOver`, `onDragLeave`, `onDrop` - Event callbacks

### kernel.sortable(container, options)

Create a sortable list.

**Options:**
- `id` (required) - Unique identifier
- `items` (required) - Array of item IDs
- `direction` - Sort direction ('vertical' | 'horizontal')
- `handle` - Handle selector
- `animation` - Animation options
- `group` - Group name (or `{ name, pull, put }`) for cross-list sorting
- `chosenClass`, `dragClass`, `ghostClass` - Classes on the dragged item
- `onSortStart`, `onSortMove`, `onSortEnd`, `onAdd`, `onRemove` - Event callbacks
- `onMove` - Return `false` to reject a position

Errors thrown by your callbacks, `kernel.on()` handlers and plugin hooks (or a promise
they return that rejects) are logged with `console.error` and a `[dragkit]` prefix; they
don't stop the drag, the other callbacks or the cleanup. `kernel.destroy()` finishes
cleaning up and then rejects with the first error thrown by a plugin's `uninstall()`.

## Collision Algorithms

DragKit supports multiple collision detection algorithms:

- **rectangle** - Any overlap between bounding boxes (default)
- **center** - Draggable center must be inside droppable
- **pointer** - Pointer position must be inside droppable
- **closest** - Closest droppable to pointer
- **custom** - Provide your own function

```typescript
const dnd = await createDragKit({
  collision: 'pointer' // or custom function
})
```

## Browser Support

- Chrome 55+
- Firefox 52+
- Safari 13+
- Edge 79+
- Mobile Safari 13+
- Chrome Android 55+

## Comparison

| Feature | DragKit | dnd-kit | react-beautiful-dnd |
|---------|---------|---------|---------------------|
| Bundle Size (gzip) | **~9KB core** | ~30KB | ~40KB |
| Dependencies | **0** | 2+ | 10+ |
| Framework | **Agnostic** | React only | React only |
| Touch Support | ✅ | ✅ | ✅ |
| Keyboard | ✅ (plugin) | ✅ | ✅ |
| Grid Sorting | ✅ | Plugin | ❌ |
| Nested Lists | ✅ (plugin) | Plugin | ❌ |
| Maintained | ✅ | ✅ | ❌ (archived) |

## License

MIT © [Ersin KOÇ](https://github.com/ersinkoc)

## Links

- [Documentation](https://dragkit.oxog.dev)
- [GitHub Repository](https://github.com/ersinkoc/DragKit)
- [NPM Package](https://www.npmjs.com/package/@oxog/dragkit)
- [Issue Tracker](https://github.com/ersinkoc/DragKit/issues)

---

**Built with ❤️ by [Ersin KOÇ](https://github.com/ersinkoc)**
