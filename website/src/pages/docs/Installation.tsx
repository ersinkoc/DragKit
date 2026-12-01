import { CodeBlock } from '@/components/code/CodeBlock'
import { TerminalWindow } from '@/components/code/TerminalWindow'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const npmInstall = 'npm install @oxog/dragkit'
const yarnInstall = 'yarn add @oxog/dragkit'
const pnpmInstall = 'pnpm add @oxog/dragkit'
const bunInstall = 'bun add @oxog/dragkit'

const tsconfig = `{
  "compilerOptions": {
    "target": "ES2020",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true
  }
}`

export function Installation() {
  return (
    <article className="prose prose-zinc dark:prose-invert max-w-none">
      <h1>Installation</h1>
      <p className="lead">
        Get started with DragKit in your project. DragKit supports React, Vue, and Svelte.
      </p>

      <h2>Package Installation</h2>
      <p>Install DragKit using your preferred package manager:</p>

      <Tabs defaultValue="npm" className="not-prose">
        <TabsList>
          <TabsTrigger value="npm">npm</TabsTrigger>
          <TabsTrigger value="yarn">yarn</TabsTrigger>
          <TabsTrigger value="pnpm">pnpm</TabsTrigger>
          <TabsTrigger value="bun">bun</TabsTrigger>
        </TabsList>
        <TabsContent value="npm">
          <TerminalWindow command={npmInstall} />
        </TabsContent>
        <TabsContent value="yarn">
          <TerminalWindow command={yarnInstall} />
        </TabsContent>
        <TabsContent value="pnpm">
          <TerminalWindow command={pnpmInstall} />
        </TabsContent>
        <TabsContent value="bun">
          <TerminalWindow command={bunInstall} />
        </TabsContent>
      </Tabs>

      <h2>Requirements</h2>
      <p>
        The core has no dependencies. Each framework is an optional peer
        dependency, needed only for the adapter you import:
      </p>
      <ul>
        <li><strong>React</strong> (<code>@oxog/dragkit/react</code>): <code>react</code> and <code>react-dom</code> 17 or higher</li>
        <li><strong>Vue</strong> (<code>@oxog/dragkit/vue</code>): <code>vue</code> 3</li>
        <li><strong>Svelte</strong> (<code>@oxog/dragkit/svelte</code>): <code>svelte</code> 3 or higher</li>
        <li><strong>Node.js</strong>: 18 or higher for tooling; DragKit itself runs in the browser (it needs the DOM)</li>
      </ul>
      <p>
        The test suite runs against React 19, Vue 3.5 and Svelte 5.
      </p>

      <h2>Entry Points</h2>
      <ul>
        <li><code>@oxog/dragkit</code> - <code>createDragKit</code>, types and array/geometry helpers such as <code>arrayMove</code></li>
        <li><code>@oxog/dragkit/plugins</code> - optional plugins (keyboard sensor, auto-scroll, multi-drag, nested sortable, snap grid, constraints, devtools)</li>
        <li><code>@oxog/dragkit/react</code>, <code>@oxog/dragkit/vue</code>, <code>@oxog/dragkit/svelte</code> - framework adapters</li>
      </ul>

      <h2>TypeScript Configuration</h2>
      <p>
        DragKit is written in TypeScript and ships type definitions for every
        entry point. The subpath entry points (<code>/react</code>,{' '}
        <code>/vue</code>, ...) are declared in <code>exports</code>, so use a{' '}
        <code>moduleResolution</code> that reads it (<code>bundler</code>,{' '}
        <code>node16</code> or <code>nodenext</code>):
      </p>

      <CodeBlock
        code={tsconfig}
        language="json"
        filename="tsconfig.json"
        showLineNumbers
      />

      <h2>Bundle Size</h2>
      <p>
        Measured with <code>npm run size</code> on the 1.1.0 build: each entry
        point plus the shared chunks it imports, gzipped. Every adapter already
        includes the kernel, so the numbers do not add up.
      </p>

      <div className="not-prose my-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg border bg-card">
            <div className="text-2xl font-bold">8.6 KB</div>
            <div className="text-sm text-muted-foreground">Core (gzipped)</div>
          </div>
          <div className="p-4 rounded-lg border bg-card">
            <div className="text-2xl font-bold">12.9 KB</div>
            <div className="text-sm text-muted-foreground">React Adapter</div>
          </div>
          <div className="p-4 rounded-lg border bg-card">
            <div className="text-2xl font-bold">9.9 KB</div>
            <div className="text-sm text-muted-foreground">Vue Adapter</div>
          </div>
          <div className="p-4 rounded-lg border bg-card">
            <div className="text-2xl font-bold">9.6 KB</div>
            <div className="text-sm text-muted-foreground">Svelte Adapter</div>
          </div>
        </div>
      </div>

      <p>
        The keyboard sensor (3.2 KB) and auto-scroll (1.4 KB) are separate chunks
        that load only when enabled. The optional plugins entry is 13.6 KB.
      </p>

      <h2>Next Steps</h2>
      <p>
        Now that you have DragKit installed, check out the Quick Start guide
        to learn how to implement your first drag and drop interface.
      </p>
    </article>
  )
}
