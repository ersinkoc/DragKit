import { defineConfig } from 'vitest/config'
import { playwright } from '@vitest/browser-playwright'
import type { BrowserCommandContext } from 'vitest/node'
import type { CDPSession } from 'playwright'

// Real-browser tests (Chromium through Playwright): what happy-dom cannot show,
// such as trusted pointer and touch input, hit testing, layout and scrolling.
// Locally, `PW_CHANNEL=chrome npm run test:browser` uses the installed Chrome.
const channel = process.env.PW_CHANNEL

type Kind = 'mouse' | 'touch'
type Action = 'down' | 'move' | 'up'

/** The last touch point per page, to interpolate `steps` like `page.mouse.move` does. */
const touches = new WeakMap<object, { x: number; y: number }>()
/** One DevTools session per page: Chromium tracks the active touch per session. */
const sessions = new WeakMap<object, Promise<CDPSession>>()

/** Convert test-frame client coordinates to page coordinates (the frame may be offset or scaled). */
async function toPage(context: BrowserCommandContext, x: number, y: number) {
  const frame = await context.frame()
  const element = await frame.frameElement()
  const box = await element.boundingBox()
  if (!box) throw new Error('The test frame has no box')
  const width = await frame.evaluate(() => window.innerWidth)
  const scale = box.width / width
  return { x: box.x + x * scale, y: box.y + y * scale }
}

export default defineConfig({
  test: {
    include: ['tests/browser/**/*.browser.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright(channel ? { launchOptions: { channel } } : {}),
      viewport: { width: 800, height: 600 },
      screenshotFailures: false,
      commands: {
        /**
         * Trusted pointer input at test-frame client coordinates. Touch input goes
         * through the Chrome DevTools protocol, so the browser applies `touch-action`
         * and implicit pointer capture as it does for a finger.
         */
        async pointer(context, kind: Kind, action: Action, x: number, y: number, steps = 1) {
          const { page } = context
          const point = await toPage(context, x, y)
          if (kind === 'mouse') {
            if (action === 'up') {
              await page.mouse.move(point.x, point.y)
              await page.mouse.up()
            } else {
              await page.mouse.move(point.x, point.y, { steps })
              if (action === 'down') await page.mouse.down()
            }
            return
          }
          let session = sessions.get(page)
          if (!session) sessions.set(page, (session = page.context().newCDPSession(page)))
          const cdp = await session
          const touch = (
            type: 'touchStart' | 'touchMove' | 'touchEnd',
            at: { x: number; y: number }
          ) =>
            cdp.send('Input.dispatchTouchEvent', {
              type,
              touchPoints: type === 'touchEnd' ? [] : [{ x: at.x, y: at.y, id: 1 }],
            })
          if (action === 'down') {
            await touch('touchStart', point)
          } else if (action === 'move') {
            const from = touches.get(page) ?? point
            for (let step = 1; step <= steps; step++) {
              await touch('touchMove', {
                x: from.x + ((point.x - from.x) * step) / steps,
                y: from.y + ((point.y - from.y) * step) / steps,
              })
            }
          } else {
            await touch('touchEnd', point)
          }
          if (action === 'up') touches.delete(page)
          else touches.set(page, point)
        },
      },
      instances: [{ browser: 'chromium' }],
    },
  },
})
