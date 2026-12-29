// The site: Astro Starlight with the Helix theme. The pages are the Markdown files of the repository,
// read where they are (src/content.config.ts); only the start page, src/home.md, is written for the site.
import { fileURLToPath } from 'node:url'
import { unified } from '@astrojs/markdown-remark'
import starlight from '@astrojs/starlight'
import helixStarlight from '@gravionlabs/helix-starlight'
import { remarkGithubAlerts } from '@gravionlabs/helix-starlight/remark'
import { defineConfig } from 'astro/config'
import starlightLinksValidator from 'starlight-links-validator'
import { remarkRepoLinks } from './src/lib/links.mts'
import { REPO_URL } from './src/lib/pages.mts'

// `/<repository>/` on GitHub Pages; the workflow sets SITE_BASE.
const base = process.env['SITE_BASE'] ?? '/'
const prefix = base.replace(/\/$/, '')
const repoRoot = fileURLToPath(new URL('..', import.meta.url))

// The picture of a shared link; previews need an absolute address.
const preview = 'https://gravionlabs.github.io/agent-events/social-preview.png'

export default defineConfig({
  base,
  // `SPEC.md` is written to `SPEC.html` and served as `/SPEC`. Not `format: 'file'`: with it Starlight
  // writes `.html` into every link.
  build: { format: 'preserve' },
  trailingSlash: 'never',
  markdown: {
    // Astro 7 defaults to Sätteri; remark plugins need the unified processor.
    processor: unified({
      remarkPlugins: [[remarkRepoLinks, { repoRoot, base }], remarkGithubAlerts],
    }),
  },
  integrations: [
    starlight({
      title: 'agent-events',
      description: 'The event format in which an agent run leaves its progress.',
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: preview } },
        { tag: 'meta', attrs: { property: 'og:image:width', content: '1200' } },
        { tag: 'meta', attrs: { property: 'og:image:height', content: '630' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: preview } },
      ],
      // The hero of the theme has no place for a picture.
      components: { Hero: './src/components/Hero.astro' },
      social: [{ icon: 'github', label: 'GitHub', href: REPO_URL }],
      customCss: ['./src/styles/helix-fixes.css'],
      sidebar: [
        { label: 'About agent-events', link: '/README' },
        { label: 'Specification', link: '/SPEC' },
        { label: 'Getting started', link: '/docs/getting-started' },
        { label: 'Writing a binding', link: '/docs/bindings' },
        { label: 'Subject kinds', link: '/docs/subject-kinds' },
        { label: 'Writing a profile', link: '/docs/profiles' },
        { label: 'Binding: jsonl-file', link: '/bindings/jsonl-file' },
        { label: 'Binding: mcp (draft)', link: '/bindings/mcp' },
      ],
      plugins: [
        helixStarlight({
          brand: '#0a4f56',
          logo: './src/assets/logo.svg',
          nav: [
            { text: 'Specification', link: '/SPEC' },
            { text: 'Getting started', link: '/docs/getting-started' },
            { text: 'Profiles', link: '/docs/profiles' },
            { text: 'jsonl-file', link: '/bindings/jsonl-file' },
            { text: 'mcp (draft)', link: '/bindings/mcp' },
          ],
        }),
        // A link that leads nowhere fails the build. Not checked: the home page with its trailing
        // slash, which the check forbids with `trailingSlash: 'never'`, and the schema files, which
        // are not pages (tests/build.spec.ts checks them).
        starlightLinksValidator({
          exclude: ({ link }) => link === `${prefix}/` || link.startsWith(`${prefix}/schema/`),
        }),
      ],
    }),
  ],
})
