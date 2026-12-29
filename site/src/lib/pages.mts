/** Which files of the repository are pages of the site, and at which address each one is. */

export const REPO_URL = 'https://github.com/GravionLabs/agent-events'
export const repoBlob = `${REPO_URL}/blob/main/`

/** The file of the start page: the one page that is written for the site. */
export const HOME_PAGE = 'site/src/home.md'

/** The pages, relative to the repository root. ADRs (`docs/adr/`) and everything else stay on GitHub. */
export const PAGE_PATTERN = [HOME_PAGE, 'README.md', 'SPEC.md', 'docs/*.md', 'bindings/*.md']

/** True for a path of the repository that is a page of the site. */
export function isPage(repoPath: string): boolean {
  return repoPath === HOME_PAGE || /^(README|SPEC|docs\/[^/]+|bindings\/[^/]+)\.md$/.test(repoPath)
}

/** The id of the page of a file, with the case of the file: `SPEC.md` gives `SPEC`. The start page is `index`. */
export function pageId(repoPath: string): string {
  return repoPath === HOME_PAGE ? 'index' : repoPath.replace(/\.md$/, '')
}

/** The path of the page below the base: `/`, `/SPEC`, `/docs/profiles`. */
export function routeOf(repoPath: string): string {
  return repoPath === HOME_PAGE ? '/' : `/${pageId(repoPath)}`
}

/** The title of a page: its first `# ` heading. */
export function titleOf(markdown: string): string | undefined {
  return /^#\s+(.+?)\s*$/m.exec(markdown)?.[1]?.replaceAll('`', '')
}
