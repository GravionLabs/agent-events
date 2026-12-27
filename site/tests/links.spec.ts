import { describe, expect, it } from 'vitest'
import { type MarkdownNode, remarkRepoLinks, rewriteLink } from '../src/lib/links.mts'
import { repoBlob } from '../src/lib/pages.mts'

const link = (url: string): MarkdownNode => ({ type: 'link', url })

describe('link rewrite of the pages', () => {
  it('turns a link to another page into its route below the base', () => {
    expect(rewriteLink('../SPEC.md', 'docs/profiles.md', '/repo/')).toBe('/repo/SPEC')
    expect(rewriteLink('subject-kinds.md#x', 'docs/profiles.md', '/')).toBe(
      '/docs/subject-kinds#x',
    )
    expect(rewriteLink('bindings/jsonl-file.md', 'SPEC.md', '/')).toBe('/bindings/jsonl-file')
    expect(rewriteLink('../bindings/mcp.md', 'docs/bindings.md', '/')).toBe('/bindings/mcp')
    expect(rewriteLink('../README.md', 'docs/bindings.md', '/repo/')).toBe('/repo/README')
    expect(rewriteLink('../../docs/getting-started.md', 'site/src/home.md', '/repo/')).toBe(
      '/repo/docs/getting-started',
    )
  })

  it('turns a link to any other repository file into a GitHub blob URL', () => {
    const rewrite = (href: string) => rewriteLink(href, 'docs/profiles.md', '/')
    expect(rewrite('adr/0001-x.md')).toBe(`${repoBlob}docs/adr/0001-x.md`)
    expect(rewrite('../examples/profiles/example/')).toBe(`${repoBlob}examples/profiles/example/`)
    expect(rewrite('../CHANGELOG.md')).toBe(`${repoBlob}CHANGELOG.md`)
  })

  it('keeps external links, anchors and paths that leave the repository', () => {
    for (const href of ['https://example.org/a.md', '//example.org', '#model', '../../x.md']) {
      expect(rewriteLink(href, 'docs/profiles.md', '/repo/')).toBe(href)
    }
  })

  it('links the schemas to the files the site serves', () => {
    expect(rewriteLink('schema/v0/core.schema.json', 'SPEC.md', '/repo/')).toBe(
      '/repo/schema/v0/core.schema.json',
    )
  })

  it('rewrites inline and reference links of a page and drops its title', () => {
    const tree: MarkdownNode = {
      type: 'root',
      children: [
        { type: 'heading', depth: 1 },
        { type: 'paragraph', children: [link('../SPEC.md')] },
        { type: 'definition', url: 'bindings.md' },
      ],
    }
    const frontmatter: Record<string, unknown> = {}
    remarkRepoLinks({ repoRoot: '/r', base: '/repo/' })(tree, {
      path: '/r/docs/profiles.md',
      data: { astro: { frontmatter } },
    })
    expect(tree.children?.map((n) => n.type)).toEqual(['paragraph', 'definition'])
    expect(tree.children?.[0]?.children?.[0]?.url).toBe('/repo/SPEC')
    expect(tree.children?.[1]?.url).toBe('/repo/docs/bindings')
    expect(frontmatter['slug']).toBe('docs/profiles')
  })

  it('leaves a file that is not a page alone', () => {
    const tree: MarkdownNode = { type: 'root', children: [link('x.md')] }
    remarkRepoLinks({ repoRoot: '/r', base: '/' })(tree, { path: '/r/docs/adr/0001.md' })
    expect(tree.children?.[0]?.url).toBe('x.md')
  })
})
