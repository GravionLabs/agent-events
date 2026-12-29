import { readFileSync } from 'node:fs'
import { brandCss } from '@gravionlabs/helix-starlight'
import { describe, expect, it, vi } from 'vitest'

const theme = vi.hoisted(() => ({ options: {} as { brand?: string; logo?: string } }))
vi.mock('@gravionlabs/helix-starlight', async (original) => {
  const module = await original<typeof import('@gravionlabs/helix-starlight')>()
  return {
    ...module,
    default: (options: Parameters<typeof module.default>[0]) => {
      theme.options = options as typeof theme.options
      return module.default(options)
    },
  }
})
await import('../astro.config.mjs')

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8')

type Rgb = [number, number, number]
const rgb = (hex: string): Rgb =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255) as Rgb
const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)

/** `color-mix(in oklab, color percent%, other)`, as the theme mixes the steps of the brand. */
function mix(color: Rgb, percent: number, other: Rgb): Rgb {
  const lab = (value: Rgb) => {
    const [r, g, b] = value.map(linear) as Rgb
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
    ]
  }
  const to = lab(other)
  const [L, a, b] = lab(color).map((v, i) => (v * percent + to[i]! * (100 - percent)) / 100) as Rgb
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => Math.min(1, Math.max(0, gamma(c)))) as Rgb
}

/** The contrast of WCAG 2. */
function contrast(a: Rgb, b: Rgb): number {
  const luminance = (value: Rgb) => {
    const [r, g, bl] = value.map(linear) as Rgb
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

describe('the brand color', () => {
  const brand = theme.options.brand as string
  const css = brandCss(brand) as string
  /** A custom property of the theme, mixed as the browser does. */
  const step = (name: string): Rgb => {
    const value = new RegExp(`--helix-brand-${name}:([^;}]+)`).exec(css)?.[1] as string
    const mixed = /^color-mix\(in oklab, (#\w{6}) (\d+)%, (white|black)\)$/.exec(value)
    if (!mixed) return rgb(value)
    return mix(rgb(mixed[1]!), Number(mixed[2]), rgb(mixed[3] === 'white' ? '#ffffff' : '#000000'))
  }
  const white = rgb('#ffffff')

  it('is set and is not the berry of partition', () => {
    expect(brand).toMatch(/^#[0-9a-f]{6}$/)
    expect(brand).not.toBe('#8f1d55')
  })

  // The backgrounds are those of the theme (`--vp-c-bg`, `--vp-c-bg-soft`, the code blocks).
  const dark = ['#1b1b1f', '#202127', '#161618']

  it.each([
    ['light', '1', ['#ffffff', '#f6f6f7']],
    ['light hover', '2', ['#ffffff', '#f6f6f7']],
    ['dark', 'dark-1', dark],
  ])('has readable text in %s', (_, name, backgrounds) => {
    for (const background of backgrounds)
      expect(contrast(step(name), rgb(background))).toBeGreaterThanOrEqual(4.5)
  })

  it('has readable text in dark hover', () => {
    // The theme would take step 2 here; site/src/styles/helix-fixes.css overrides it.
    const fixes = read('../src/styles/helix-fixes.css')
    const rule =
      /:root:not\(\[data-theme='light'\]\) \.sl-markdown-content a[^{]*:hover \{\s*color: var\(--vp-c-brand-(\d)\);/
    const name = rule.exec(fixes)?.[1]
    expect(name).toBeDefined()
    for (const background of dark)
      expect(contrast(step(`dark-${name}`), rgb(background))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['3', '2', 'dark-3', 'dark-2'])('has readable buttons: white on step %s', (name) => {
    expect(contrast(white, step(name))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('the start page', () => {
  const home = read('../src/home.md')
  const readme = read('../../README.md')
  const commands = [...home.matchAll(/```sh\n([\s\S]*?)```/g)].map((m) => (m[1] as string).trim())

  it('installs, validates and folds with one command each, all from the README', () => {
    expect(commands).toHaveLength(3)
    expect(commands[0]).toMatch(/^npm install /)
    expect(commands[1]).toContain('agent-events validate')
    expect(commands[2]).toContain('agent-events state')
    const lines = readme.split('\n').map((line) => line.split(/\s+#/)[0]!.trim())
    for (const command of commands) expect(lines).toContain(command)
  })

  it('installs a version that has the state command', () => {
    const [, major, minor] = /#v(\d+)\.(\d+)\./.exec(commands[0] as string) ?? []
    // v0.1.0 has no `state`
    expect(Number(major) * 1000 + Number(minor)).toBeGreaterThanOrEqual(2)
  })

  it('leads to the getting-started guide', () => {
    expect(home).toContain('](../../docs/getting-started.md)')
  })

  it('has the logo as favicon too', () => {
    expect(theme.options.logo).toBe('./src/assets/logo.svg')
    expect(read('../public/favicon.svg')).toBe(read('../src/assets/logo.svg'))
  })
})
