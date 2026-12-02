/**
 * Vitest Global Test Setup
 */

// happy-dom 12 has no DOMMatrixReadOnly; browsers do. Support the translate-only
// matrices that DragKit reads from computed transforms.
if (typeof globalThis.DOMMatrixReadOnly === 'undefined') {
  class TranslateMatrix {
    a = 1
    b = 0
    c = 0
    d = 1
    m41 = 0
    m42 = 0
    constructor(transform = '') {
      const match = /translate(?:3d)?\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px/.exec(transform)
      if (match) {
        this.m41 = Number(match[1])
        this.m42 = Number(match[2])
      }
    }
  }
  ;(globalThis as Record<string, unknown>).DOMMatrixReadOnly = TranslateMatrix
}

// happy-dom 12 exposes no DOMRect constructor either.
if (typeof globalThis.DOMRect === 'undefined') {
  class Rect {
    constructor(
      public x = 0,
      public y = 0,
      public width = 0,
      public height = 0
    ) {}
    get left() {
      return Math.min(this.x, this.x + this.width)
    }
    get top() {
      return Math.min(this.y, this.y + this.height)
    }
    get right() {
      return Math.max(this.x, this.x + this.width)
    }
    get bottom() {
      return Math.max(this.y, this.y + this.height)
    }
    toJSON() {
      return { x: this.x, y: this.y, width: this.width, height: this.height }
    }
  }
  ;(globalThis as Record<string, unknown>).DOMRect = Rect
}

export {}
