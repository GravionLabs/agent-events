import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'

const site = fileURLToPath(new URL('..', import.meta.url))
const dist = join(site, 'dist')
const schemaDir = fileURLToPath(new URL('../../schema/v0/', import.meta.url))
const schemas = readdirSync(schemaDir).filter((f) => f.endsWith('.json'))
const base = '/agent-events/'

/** The HTML files GitHub Pages serves today: a page that moves breaks links from outside. */
const pages = [
  '404.html',
  'README.html',
  'SPEC.html',
  'bindings/jsonl-file.html',
  'bindings/mcp.html',
  'docs/bindings.html',
  'docs/getting-started.html',
  'docs/profiles.html',
  'docs/subject-kinds.html',
  'index.html',
]

/** Every file below dir, as paths relative to dir with / separators. */
function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(join(dir, e.name), `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  )
}

const html = (page: string) => readFileSync(join(dist, page), 'utf8')

/** Whether GitHub Pages answers the address: a file, or the page of that name. */
function served(path: string): boolean {
  const file = join(dist, path === '' ? 'index.html' : path)
  return (existsSync(file) && statSync(file).isFile()) || existsSync(`${file}.html`)
}

beforeAll(() => {
  // Without the variables Vitest sets for itself: with its BASE_URL the pages would link from `/`.
  const { BASE_URL, DEV, MODE, NODE_ENV, PROD, ...env } = process.env
  execFileSync('pnpm', ['run', 'build'], {
    cwd: site,
    stdio: 'pipe',
    env: { ...env, SITE_BASE: base },
  })
}, 180_000)

describe('the built site', () => {
  it('has at least one schema to publish', () => {
    expect(schemas.length).toBeGreaterThan(0)
  })

  it.each(schemas)('serves schema/v0/%s', (file) => {
    expect(existsSync(join(dist, 'schema', 'v0', file))).toBe(true)
  })

  it('has exactly the pages of the published site, no ADRs or other docs', () => {
    expect(
      listFiles(dist)
        .filter((f) => f.endsWith('.html'))
        .sort(),
    ).toEqual(pages)
  })

  it.each(pages)('%s links only to addresses the site serves', (page) => {
    const broken = [...html(page).matchAll(/(?:href|src)="([^"#?]*)/g)]
      .map((m) => m[1] as string)
      .filter((url) => url.startsWith('/') && !url.startsWith('//'))
      // the home link has no trailing slash (`trailingSlash: 'never'`); GitHub Pages redirects it
      .filter((url) => url !== base.slice(0, -1))
      .filter((url) => !url.startsWith(base) || !served(url.slice(base.length)))
    expect(broken).toEqual([])
  })

  it('lets a wide table scroll instead of the page', () => {
    const css = listFiles(dist)
      .filter((f) => f.endsWith('.css'))
      .map(html)
      .join('')
    expect(css).toMatch(/table:not\([^{]*\{display:block;overflow-x:auto\}/)
  })

  it('has the hero and the feature cards on the home page', () => {
    const home = html('index.html')
    expect(home).toContain('class="VPHero"')
    expect(home.match(/class="VPFeature"/g)).toHaveLength(4)
  })

  it('has the picture beside the hero and a short start below the cards', () => {
    const home = html('index.html')
    expect(home.indexOf('class="hero-picture-svg"')).toBeGreaterThan(home.indexOf('class="VPHero"'))
    expect(home.indexOf('id="start"')).toBeGreaterThan(home.indexOf('class="VPFeatures"'))
    expect(home).toContain(`href="${base}docs/getting-started"`)
    // what the README has is on its own page
    expect(home).not.toContain('<table')
    expect(home).not.toMatch(/id="(contents|development|release)"/)
  })

  it('leads from each card to a page and a heading that exist', () => {
    const cards = [...html('index.html').matchAll(/<a[^>]*class="VPFeature"[^>]*>/g)].map(
      (m) => /href="([^"]*)"/.exec(m[0])?.[1] as string,
    )
    expect(cards).toEqual(
      ['SPEC', 'docs/bindings', 'docs/profiles', 'README#validate-a-run-file'].map((p) => base + p),
    )
    expect(html('README.html')).toContain('id="validate-a-run-file"')
  })

  it('has the README as "About agent-events", first in the sidebar', () => {
    const readme = html('README.html')
    expect(readme).toMatch(/<h1[^>]*>About agent-events<\/h1>/)
    expect(readme).toMatch(/<table/)
    const sidebar = html('SPEC.html').split('sidebar-content')[1] as string
    expect(/<a[^>]*href="([^"]*)"/.exec(sidebar)?.[1]).toBe(`${base}README`)
  })

  it('has the logo, the favicon and the preview picture', () => {
    const home = html('index.html')
    expect(home).toMatch(/<img[^>]*src="[^"]*logo[^"]*\.svg"/)
    expect(home).toContain(`href="${base}favicon.svg"`)
    expect(existsSync(join(dist, 'favicon.svg'))).toBe(true)
    expect(home).toContain(
      'property="og:image" content="https://gravionlabs.github.io/agent-events/social-preview.png"',
    )
    // the width and height in the header of the PNG
    const png = readFileSync(join(dist, 'social-preview.png'))
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  })

  it('has the sidebar, the nav links and the search on a content page', () => {
    const page = html('SPEC.html')
    expect(page).toContain('sidebar-content')
    expect(page).toContain(`href="${base}docs/getting-started"`)
    expect(page).toContain('<site-search')
    expect(existsSync(join(dist, 'pagefind', 'pagefind.js'))).toBe(true)
  })
})
