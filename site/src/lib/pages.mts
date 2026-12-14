/** Which files of the repository are pages of the site, and at which address each one is. */

export const REPO_URL = 'https://github.com/GravionLabs/agent-events'
export const repoBlob = `${REPO_URL}/blob/main/`

/** The pages, relative to the repository root. ADRs (`docs/adr/`) and everything else stay on GitHub. */
export const PAGE_PATTERN = ['README.md', 'SPEC.md', 'docs/*.md', 'bindings/*.md']

/** True for a path of the repository that is a page of the site. */
export function isPage(repoPath: string): boolean {
  return /^(README|SPEC|docs\/[^/]+|bindings\/[^/]+)\.md$/.test(repoPath)
}

/** The id of the page of a file, with the case of the file: `SPEC.md` gives `SPEC`. `README.md` is the home. */
export function pageId(repoPath: string): string {
  return repoPath === 'README.md' ? 'index' : repoPath.replace(/\.md$/, '')
}

/** The path of the page below the base: `/`, `/SPEC`, `/docs/profiles`. */
export function routeOf(repoPath: string): string {
  return repoPath === 'README.md' ? '/' : `/${pageId(repoPath)}`
}

/** The title of a page: its first `# ` heading. */
export function titleOf(markdown: string): string | undefined {
  return /^#\s+(.+?)\s*$/m.exec(markdown)?.[1]?.replaceAll('`', '')
}
