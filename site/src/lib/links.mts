/** The links of the pages: the Markdown links to files of the repository, turned into links of the site. */
import { posix, relative } from 'node:path'
import { isPage, repoBlob, routeOf } from './pages.mts'

/**
 * The address on the site of a link in the page `pagePath` (a path in the repository). A link to
 * another page becomes its route below `base`, a schema the file the site serves, and every other
 * repository file a link to GitHub.
 */
export function rewriteLink(href: string, pagePath: string, base: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('//')) return href
  const [, pathPart = '', suffix = ''] = /^([^?#]*)(.*)$/.exec(href) ?? []
  const repoPath = posix.normalize(
    pathPart.startsWith('/') ? pathPart.slice(1) : posix.join(posix.dirname(pagePath), pathPart),
  )
  if (repoPath.startsWith('..')) return href
  const prefix = base.replace(/\/$/, '')
  if (isPage(repoPath)) return prefix + routeOf(repoPath) + suffix
  if (repoPath.startsWith('schema/v0/')) return `${prefix}/${repoPath}${suffix}`
  return repoBlob + repoPath + suffix
}

/** The parts of the Markdown tree (mdast) that the plugin reads and changes. */
export interface MarkdownNode {
  type: string
  depth?: number
  url?: string
  children?: MarkdownNode[]
}

/** The parts of the file (vfile) that the plugin reads and changes. */
export interface MarkdownFile {
  path?: string
  data?: { astro?: { frontmatter?: Record<string, unknown> } }
}

/**
 * What starlight-links-validator reads from the front matter of a rendered page: `slug`, because it
 * takes the address of a page from its place below `src/content/docs` and these pages are elsewhere,
 * and the hero links with the base, which the hero adds only when it renders.
 */
function prepareForLinkCheck(frontmatter: Record<string, unknown>, page: string, base: string) {
  frontmatter['slug'] = routeOf(page).slice(1) || '/'
  const hero = frontmatter['hero'] as { actions?: { link: string }[] } | undefined
  if (!hero?.actions) return
  const prefix = base.replace(/\/$/, '')
  const actions = hero.actions.map((action) =>
    action.link.startsWith('/') ? { ...action, link: `${prefix}${action.link}` } : action,
  )
  frontmatter['hero'] = { ...hero, actions }
}

function visitLinks(node: MarkdownNode, change: (url: string) => string): void {
  // `definition` is the target of a reference link (`[text][name]`).
  if ((node.type === 'link' || node.type === 'definition') && node.url !== undefined) {
    node.url = change(node.url)
  }
  for (const child of node.children ?? []) visitLinks(child, change)
}

/**
 * The remark plugin of the site: every link of a page goes through {@link rewriteLink}, and the first
 * `# ` heading is dropped, because Starlight renders the title of the page itself.
 */
export function remarkRepoLinks({ repoRoot, base }: { repoRoot: string; base: string }) {
  return (tree: MarkdownNode, file: MarkdownFile) => {
    if (!file.path) return
    const page = relative(repoRoot, file.path).replaceAll('\\', '/')
    if (!isPage(page)) return
    const frontmatter = file.data?.astro?.frontmatter
    if (frontmatter) prepareForLinkCheck(frontmatter, page, base)
    const children = tree.children ?? []
    const title = children.findIndex((node) => node.type === 'heading' && node.depth === 1)
    if (title !== -1) children.splice(title, 1)
    visitLinks(tree, (url) => rewriteLink(url, page, base))
  }
}
