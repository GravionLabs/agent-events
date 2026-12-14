import { afterEach, describe, expect, it, vi } from 'vitest'

const validator = vi.hoisted(() => vi.fn(() => ({ name: 'links', hooks: {} })))
vi.mock('starlight-links-validator', () => ({ default: validator }))

/** The site config, imported fresh so that SITE_BASE is read again. */
async function loadConfig() {
  vi.resetModules()
  return (await import('../astro.config.mjs')).default
}

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('the Astro config', () => {
  it('uses / as base when SITE_BASE is not set', async () => {
    vi.stubEnv('SITE_BASE', undefined)
    expect((await loadConfig()).base).toBe('/')
  })

  it('takes the base from SITE_BASE', async () => {
    vi.stubEnv('SITE_BASE', '/repo/')
    expect((await loadConfig()).base).toBe('/repo/')
  })

  it('serves the pages without .html and without a trailing slash', async () => {
    const config = await loadConfig()
    expect(config.build?.format).toBe('preserve')
    expect(config.trailingSlash).toBe('never')
  })

  it('checks the internal links in the build', async () => {
    validator.mockClear()
    await loadConfig()
    expect(validator).toHaveBeenCalledOnce()
  })
})
