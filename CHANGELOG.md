# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed

- `kernel.destroy()`: when a plugin's `uninstall()` throws or rejects, the kernel still
  clears its event handlers, forgets every plugin and can be initialized again, then
  rejects with that error. Before, `kernel.on()` handlers kept firing, the failing plugin
  stayed registered and `initialize()` did nothing.
- An error thrown by a draggable, droppable or sortable callback (`onDragEnd`, `onRemove`,
  `onDragLeave`, ...) or a keyboard announcement no longer skips the other callbacks of the
  same drag: a throwing `onDragEnd` skipped the drop zone's `onDrop`, and a throwing
  `onRemove` skipped `onAdd` and `onSortEnd`. The error is logged with `console.error`
  (`[dragkit] Error in onDragEnd:`) instead of escaping from the pointer or keyboard event.
- A promise returned by a `kernel.on()` handler, a callback above or a React `DragProvider`
  `onDragStart` / `onDragMove` / `onDragEnd` / `onDragCancel` that rejects is logged with
  `console.error`. Before, it was an unhandled promise rejection, which stops a Node
  process (tests, SSR) by default.
- Errors from `kernel.on()` handlers and plugin hooks are logged with the `[dragkit]`
  prefix.

## [1.4.5] - 2026-12-04

### Fixed

- Vue `createDragKitPlugin()` and Svelte `createDragKitStore()`: when a plugin's
  `uninstall()` throws or rejects, `app.unmount()` / `store.destroy()` log the error with
  `console.error` (`[dragkit] destroy failed:`). Before, the failed kernel `destroy()` was
  left as an unhandled promise rejection, which stops a Node process (tests, SSR) by default.

## [1.4.4] - 2026-12-04

### Fixed

- `createDragKit()` / `configure()`: an option passed as `undefined` (forwarded unset)
  replaced the default, so `createDragKit({ animation: undefined })` turned off the
  default sortable animation (`200ms ease-out`) and `getOptions()` reported `undefined`.
  `undefined` options now keep the default (in `configure()`, the current value);
  `animation: false` still turns the animation off.

## [1.4.3] - 2026-12-03

### Fixed

- Auto-scroll: the pointer on the first row or column of the window or a scroll
  container (`clientY` / `clientX` equal to its top / left edge) now scrolls up / left
  at full speed. It did not scroll at all there, while the last row and column did.

## [1.4.2] - 2026-12-02

### Documentation

- The vanilla README examples passed `document.querySelector(...)` (possibly `null`) where
  an `HTMLElement` is required, so they did not compile as TypeScript. They are TypeScript
  blocks now, with a `!` on each lookup and a note to drop it in plain JavaScript.
- Every README example is tested: `tests/readme/readme-examples.test.tsx` runs each
  TypeScript block verbatim against the sources (happy-dom, pointer-event drags) and fails
  when a README block changes without it.

## [1.4.1] - 2026-12-02

### Fixed

- A keyboard drag cleared the element's inline `transform` when it ended (drop, cancel,
  or the draggable or kernel destroyed mid-drag), even when DragKit had not set it (for
  example a `scale()` of the app). The keyboard sensor now restores the transform the
  element had before the drag, like the pointer sensor.

## [1.4.0] - 2026-12-02

### Fixed

- Auto-scroll ran past the end of a list or the page while an item was held at the edge:
  the dragged element follows the scroll, its translate grew the scrollable area, and
  that let auto-scroll go on forever. Auto-scroll now stops at the scroll extent measured
  when the drag started.
- During auto-scroll the dragged element trailed the still pointer by one scroll step,
  because the browser fires `scroll` only in the next frame. Auto-scroll now moves the
  element along (and re-evaluates the sortable index and drop target) in the frame it
  scrolls.
- Destroying a draggable, or the kernel, cleared the element's inline `transform` even
  when DragKit had not set it (for example a `rotate()` of the app); only DragKit's own
  translate is cleared now.

### Added

- Real-browser test suite (`npm run test:browser`, Vitest browser mode with Playwright
  Chromium, run in CI by `.github/workflows/browser.yml`): mouse and touch drags, pointer
  capture loss, auto-scroll under a still pointer, keyboard sorting focus, `bounds` after
  scrolling, and cleanup when the kit or the dragged item is destroyed mid-drag.

## [1.3.0] - 2026-12-02

### Fixed

- When the page or a list scrolled under a still pointer (for example with
  `autoScroll`), the dragged element scrolled away from the pointer and nothing was
  re-evaluated until the pointer moved again. The pointer sensor now follows scroll
  events during a drag: it emits `drag:move` with a `delta` that keeps the element under
  the pointer, so the sortable preview and the drop target update right away.
  `drag:move` has a new optional `scroll` field (the part of `delta` that comes from
  scrolling); `DragOverlay`, which is fixed to the viewport, uses `delta - scroll`.
- The `bounds` option clamped with the element and bounds boxes measured when the drag
  started, so after the page or a list scrolled during the drag the element stopped
  short of the bounds or left them. Both boxes are now measured on every move.
- `kernel.destroy()` uninstalled all plugins at once, in registration order, so the core
  plugins were gone before optional plugins cleaned up: for example `multiDrag` left its
  selection class on the selected elements. Plugins are now uninstalled one at a time,
  newest first; a failing uninstall no longer stops the others (its error is still
  thrown).

## [1.2.1] - 2026-12-02

### Fixed

- Sortable lists dropped an item at the wrong position when the list or the page
  scrolled during the drag (for example with `autoScroll`): item positions measured
  at the start of the drag were not adjusted for the scroll. They now follow the
  scroll of the list and of its ancestors.
- Dropping a sortable item moved its element in the DOM, which took keyboard focus
  away from it: after every keyboard sort, focus fell back to the page. Focus now
  stays on the moved item (or the element inside it that had focus).
- Destroying the draggable that is being dragged (for example a React item unmounted
  mid-drag) did not end the drag: the grabbing cursor and drop-zone classes stayed,
  the pointer gesture kept its document listeners, and the next release fired
  `onDragEnd`/`onDrop` for the destroyed draggable. The drag is now cancelled
  (`drag:cancel` with reason `programmatic`) and the pointer and keyboard sensors
  release it.

## [1.2.0] - 2026-12-02

### Fixed

- The `@oxog/dragkit/react` declarations referred to `React.PointerEvent` and
  `React.KeyboardEvent` through the `React` UMD global without importing it, so they
  failed to type-check unless `@types/react` was loaded as a global type. They now
  import `PointerEvent` and `KeyboardEvent` from `react` (same types).

### Changed

- `typesVersions` maps the subpaths (`plugins`, `react`, `vue`, `svelte`) to their
  declarations for TypeScript's `node10` (`moduleResolution: "node"`) resolution.
- `@types/react` is declared as an optional peer dependency (the `./react` declarations
  import `react`).
- `engines.node` is written `>=18` (was `>=18.0.0`; same range).

### Internal

- Tooling: adopted oxog-standard. Lint is ESLint 10 with typescript-eslint
  recommended-type-checked (plus the React hooks rules for the React adapter); managed
  CI (Node 18 to 26) and Trusted Publishing release workflow; packed-archive checks with
  publint and Are The Types Wrong.

## [1.1.1] - 2026-12-01

### Fixed

- `require('@oxog/dragkit/svelte')` failed with `ERR_REQUIRE_ESM` on Node versions without `require(esm)` (Node 18, Node 20 before 20.19): the Svelte adapter imported `svelte/store` at runtime, and Svelte ships ESM only. The adapter now implements the Svelte store contract itself (same behaviour as `svelte/store`, checked against it in the tests), so it no longer loads `svelte` at runtime. Types still come from `svelte/store`.

## [1.1.0] - 2026-11-30

First release since 1.0.1. It also contains the changes listed under 1.0.2 and
1.0.3, which were never published to npm.

### Fixed
- `sortable()` and `sortableGrid()` now sort. Previously they only stored the
  `items` array: dragging did nothing and `onSortEnd` never fired. Items are the
  container's elements with a matching `data-item-id`; neighbours move aside while
  dragging, and on drop `items` and the DOM order are updated and `sort:start`,
  `sort:move`, `sort:end` (plus `sort:add`/`sort:remove` between lists of the same
  `group`) are emitted. `onMove` can veto a position; nested lists sort independently;
  an item removed mid-drag aborts the sort.
- Vue: `app.use(createDragKitPlugin())` followed by `app.mount()` left every
  composable without a kernel (the plugin provided it only after an async step).
  Composables now register once the kernel is ready, and the kernel is destroyed
  on `app.unmount()`.
- Vue: `isDragging`, `isOver` and `canDrop` stayed set after a cancelled drag;
  `useSortable` items were not drop targets for each other.
- Svelte: actions used right after `createDragKitStore()` were never registered
  (the kernel was not ready yet). They now wait for it. `sortableItem` items are
  drop targets and `createSortableStore` reorders its items on drop and reports
  `activeId`, `overIndex` and `isDragging`.
- React: `useDroppable` re-registered its zone on every render when `data` or
  `accept` were inline objects, which fired spurious `drag:leave`/`drag:enter`.
- React: `DragOverlay` moved at twice the pointer speed (pointer position plus
  delta); it now follows the dragged element. A pending drop animation no longer
  clears the overlay of the next drag, and its timer is cleared on unmount.
- React: list items in `useSortable` made room by a fixed 100px; they now move by
  the dragged item's size plus the gap.
- React: `aria-describedby` pointed to an element that did not exist; the provider
  now renders the keyboard instructions.
- React: the `autoScroll` prop and the kernel `autoScroll` option were ignored.
- Keyboard sensor (default fixed-step mode): the element moved only one step when
  the browser reported its transformed position; Space/Enter typed into an input or
  button inside a draggable started a drag; drops ignored `accept`; per-item
  callbacks (`onDragStart`, `onDragEnd`, `onDrop`, ...) were not called.
- `constraints()` bounds were computed from the already translated element and
  pushed items far outside the bounds.
- `snapGrid()` left its grid overlay and `multiDrag()` left the other selected items
  translated after a cancelled drag.
- `nestedSortable()`: a destroyed tree could not be created again with the same id;
  ids containing quotes broke the element lookup.
- `kernel.detectCollision(draggable)` without a position returned the draggable's
  own drop zone or zones that reject it.
- `kernel.destroy()` left `data-draggable-id`/`data-droppable-id` on elements and
  cancels an active pointer drag properly.
- `removeSensor()` logged to the console instead of detaching; `getSensors()`
  always returned `[]`.
- `getActiveDroppable()` always returned `null`.
- Subpath entry points bundled separate copies of the kernel, so e.g. a kernel
  created by the Svelte adapter was not `instanceof DragKitKernel` from the main entry.

### Added
- Pointer drags: `distance` and `delay` activation (so clicks are not drags),
  `bounds`, `cursorGrabbing`, Escape to cancel, and suppression of the click that
  follows a drag. A second drag cannot start while one is active.
- `sensors` is honoured: `'pointer'` (mouse, pen), `'touch'` (touch pointers) and
  `'keyboard'` (loads the keyboard sensor). `autoScroll: true | options` loads
  auto-scroll. Both load on demand.
- `activeClass` on droppables is applied while an accepted item is dragged.
- Keyboard sensor announces pick up, hover, drop and cancel by default (override
  via `announcements`, or pass `false`); focus leaving the item cancels the drag.
- Svelte `store.ready` (a promise for the kernel).
- `SortEndEvent.to` (destination list).
- `./package.json` export; CI workflow; manual npm publish workflow; package check
  (`npm run test:package`) that installs the packed archive and loads every entry
  with ESM, CommonJS and NodeNext types.

### Changed
- `dragClass` is added only while the item is dragged (it was added permanently on
  registration).
- Draggables (or their handles) get `touch-action: none` so touch drags are not
  cancelled by browser panning; the previous value is restored on destroy.
- The keyboard sensor starts only from the focused item itself or its handle, and
  its positions are the item centre in both modes.
- `sortable.isDragging()` is true only while one of its own items is dragged.
- Shared code is split into chunks (`dist/chunk-*.js`). The core entry is about
  9 KB gzipped now that sortable lists work; the README no longer claims 5 KB.

### Deprecated
- `preview`/`previewClass` (draggable), `dropIndicator` (sortable),
  `onNestChange` (nestedSortable), `PointerSensorOptions`, `TouchSensorOptions`:
  accepted but not implemented. The `touch-sensor` plugin is a no-op; touch input is
  handled by the pointer sensor.

## [1.0.3] - unpublished

### Fixed
- Resolve pointer drops from the release coordinates, with priority for nested targets in the same provider.
- Move React grid previews to each adjacent slot's measured position while keeping the drop slots stable.

### Changed
- The React bundle budget is 9 KiB gzip to accommodate keyboard and pointer support. The core budget remains 5 KiB gzip.

## [1.0.2] - unpublished

### Fixed
- Enable keyboard drag in the React provider with directional navigation among visible drop targets.
- Preserve registrations through React renders and isolate item IDs between drag providers.

## [1.0.1] - 2025-12-29

### Added

#### Framework Adapters
- ⚛️ **React Adapter** - Full React 18+ support with hooks
  - `DragProvider` - Context provider for drag and drop state
  - `useDraggable` - Hook to make elements draggable
  - `useDroppable` - Hook to create drop zones
  - `useSortable` - Hook for sortable items
  - `SortableContext` - Context for sortable lists
  - `DragOverlay` - Customizable drag overlay component

- 🟢 **Vue Adapter** - Vue 3 Composition API support
  - `DragKitPlugin` - Vue plugin for global installation
  - `useDraggable` - Composable for draggable elements
  - `useDroppable` - Composable for drop zones
  - `useSortable` - Composable for sortable items
  - `useDragContext` - Access drag state anywhere

- 🟠 **Svelte Adapter** - Svelte 5+ support with actions
  - `draggable` - Action for draggable elements
  - `droppable` - Action for drop zones
  - `createSortableStore` - Store for sortable lists

#### Optional Plugins
- ⌨️ **keyboard-sensor** - Full keyboard navigation support
- 📜 **auto-scroll** - Auto-scroll when dragging near container edges
- 👆 **multi-drag** - Select and drag multiple items
- 🌳 **nested-sortable** - Support for nested/tree structures
- 📐 **snap-grid** - Snap to grid while dragging
- 🔒 **constraints** - Axis locking and boundary constraints
- 🔧 **drag-devtools** - Visual debugging panel

#### Documentation Website
- 🌐 Full documentation website at https://dragkit.oxog.dev
- 📖 Getting Started guide
- 📚 API Reference documentation
- 🎮 Interactive Playground
- 💡 Real-world Examples (Sortable List, Kanban Board, Grid Layout, Nested Containers)

### Improved
- 🧪 **Test Coverage** - 788 tests with 94.81% statement coverage
- 🔒 **Type Safety** - Improved optional chaining and type assertions
- 📦 **Bundle Size** - Optimized tree-shaking for all adapters

### Fixed
- Fixed type safety issues with optional chaining
- Improved error handling in sensor plugins

## [1.0.0] - 2025-12-28

### Added

#### Core Features
- ✨ Zero-dependency drag and drop system with micro-kernel architecture
- 🎯 Draggable elements with customizable handles and previews
- 📦 Droppable zones with type-based acceptance filtering
- 📋 Sortable lists (vertical and horizontal)
- 🔲 Sortable grids with column support
- 🎨 FLIP animation system for smooth reordering
- 🔍 Multiple collision detection algorithms (rectangle, center, pointer, closest)

#### Core Plugins (Auto-loaded)
- **drag-manager** - Draggable element lifecycle and state management
- **drop-manager** - Droppable zone registration and accept logic
- **sortable-engine** - List and grid sorting with animation
- **pointer-sensor** - Mouse and pointer event handling with activation constraints
- **touch-sensor** - Touch event support for mobile devices
- **collision-detector** - Hit testing with multiple algorithms

#### Type System
- 📝 Full TypeScript support with strict mode
- 🔒 Complete type definitions for all APIs
- ✅ Type-safe event system
- 🎯 Generics for plugin and event handlers

#### Utilities
- 🧰 Array manipulation (arrayMove, arrayInsert, arrayRemove, arraySwap)
- 📐 Geometry calculations (collision, center, distance)
- 🌐 DOM utilities (scrollable ancestors, cloning, visibility)
- 🎬 Animation utilities (FLIP technique)
- 📜 Scroll utilities (auto-scroll calculations)

#### Developer Experience
- 📦 Dual package (ESM + CJS)
- 🌳 Tree-shakeable exports
- 📖 Comprehensive inline documentation (JSDoc)
- 🎨 Clean, intuitive API design
- ⚡ Bundle size < 5KB (core)

### Technical Details

#### Architecture
- Implemented micro-kernel pattern with plugin registry
- Type-safe event bus for inter-component communication
- Plugin system with lifecycle hooks
- Lazy-loadable optional plugins

#### Browser API Usage
- PointerEvents API for unified input handling
- TouchEvents for mobile support
- MutationObserver (ready for future features)
- ResizeObserver (ready for future features)
- requestAnimationFrame for smooth animations
- getBoundingClientRect for position calculations

#### Build & Tooling
- **tsup** for bundling (ESM + CJS)
- **TypeScript 5.3** with strict mode
- **Vitest** for testing framework
- **ESLint** for code quality
- **GitHub Actions** for CI/CD

### Package Information

- **Package Name**: \`@oxog/dragkit\`
- **Version**: 1.0.0
- **Bundle Size**: 14.55 KB (not minified), target < 5KB minified+gzipped
- **Dependencies**: 0 (zero runtime dependencies)
- **License**: MIT
- **Author**: Ersin KOÇ
- **Repository**: https://github.com/ersinkoc/dragkit
- **Homepage**: https://dragkit.oxog.dev

### Browser Support

- Chrome 55+
- Firefox 52+
- Safari 13+
- Edge 79+
- Mobile Safari 13+
- Chrome Android 55+

### Notes

This is the initial release of DragKit. The package provides a solid foundation for drag and drop interactions with:
- Production-ready core functionality
- Extensible plugin architecture

[1.1.0]: https://github.com/ersinkoc/DragKit/releases/tag/v1.1.0
[1.0.1]: https://github.com/ersinkoc/DragKit/releases/tag/v1.0.1
[1.0.0]: https://github.com/ersinkoc/DragKit/releases/tag/v1.0.0
