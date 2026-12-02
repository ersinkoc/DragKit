/**
 * Touch Sensor Plugin
 *
 * Kept for compatibility. Touch input is handled by the pointer sensor through
 * Pointer Events (draggables get `touch-action: none` so the browser does not
 * pan instead); this plugin does not listen to anything itself.
 */

import type { Plugin, Kernel, Sensor } from '../../types'

export const touchSensorPlugin: Plugin = {
  name: 'touch-sensor',
  version: '1.0.0',
  type: 'core',

  install(kernel: Kernel) {
    const sensor = new TouchSensor(kernel)
    sensor.attach(kernel)
  },

  uninstall() {
    // Cleanup
  },
}

export class TouchSensor implements Sensor {
  type = 'touch' as const
  private active = false

  constructor(_kernel: Kernel) {}

  attach(_kernel: Kernel): void {
    // Touch sensor implementation
  }

  detach(): void {
    // Cleanup
  }

  isActive(): boolean {
    return this.active
  }

  activate(_element: HTMLElement, _event: Event): void {
    this.active = true
  }

  deactivate(): void {
    this.active = false
  }
}
