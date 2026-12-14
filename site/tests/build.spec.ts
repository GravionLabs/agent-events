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
      // Starlight's default favicon: the site has none, as before
      .filter((url) => url !== `${base}favicon.svg`)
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
    expect(home.match(/class="VPFeature"/g)).toHaveLength(3)
  })

  it('has the sidebar, the nav links and the search on a content page', () => {
    const page = html('SPEC.html')
    expect(page).toContain('sidebar-content')
    expect(page).toContain(`href="${base}docs/getting-started"`)
    expect(page).toContain('<site-search')
    expect(existsSync(join(dist, 'pagefind', 'pagefind.js'))).toBe(true)
  })
})
