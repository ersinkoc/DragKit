/**
 * The exported version must match the published package.
 */
import { describe, expect, it } from 'vitest'
import { version } from '../src'
import manifest from '../package.json'

describe('version', () => {
  it('matches package.json', () => {
    expect(version).toBe(manifest.version)
  })
})
