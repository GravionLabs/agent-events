// The pages stay where they are in the repository, outside `src/content/docs`: a content collection
// with a `glob` loader reads them in place.
import { readFileSync } from 'node:fs'
import { docsSchema } from '@astrojs/starlight/schema'
import { helixSchema } from '@gravionlabs/helix-starlight/schema'
import { glob, type Loader } from 'astro/loaders'
import { defineCollection } from 'astro:content'
import { HOME } from './lib/home.mts'
import { PAGE_PATTERN, pageId, titleOf } from './lib/pages.mts'

const pages = glob({
  base: '..',
  pattern: PAGE_PATTERN,
  generateId: ({ entry }) => pageId(entry),
})

/**
 * The glob loader, with the front matter the Markdown does not have: the title from the first heading,
 * and the hero of the home page.
 */
const docs: Loader = {
  name: 'agent-events-docs',
  load: (context) =>
    pages.load({
      ...context,
      parseData: (props) =>
        context.parseData({
          ...props,
          data: {
            ...props.data,
            ...(props.id === 'index' ? HOME : {}),
            title: titleOf(readFileSync(props.filePath!, 'utf8')),
          },
        }),
    }),
}

export const collections = {
  docs: defineCollection({ loader: docs, schema: docsSchema({ extend: helixSchema }) }),
}
