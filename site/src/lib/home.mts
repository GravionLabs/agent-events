/**
 * The front matter of the start page: the hero and the feature cards above `src/home.md`. The picture
 * beside the hero is in `components/Hero.astro`.
 */
export const HOME = {
  template: 'splash',
  hero: {
    actions: [
      { text: 'Get started', link: '/docs/getting-started', variant: 'primary' },
      { text: 'Specification', link: '/SPEC', variant: 'secondary' },
    ],
  },
  vpHero: {
    name: 'agent-events',
    text: 'An event format for agent runs',
    tagline:
      'The events in which a run leaves its progress, independent of harness, skill and transport.',
  },
  features: [
    {
      title: 'Core',
      details: 'Events, subjects, tasks, attention, commands, profiles and compatibility.',
      link: '/SPEC',
    },
    {
      title: 'Bindings',
      details: 'A binding carries the format over a transport: a file, or a stream such as MCP.',
      link: '/docs/bindings',
    },
    {
      title: 'Profiles',
      details: 'A profile adds the event types and fields of one kind of run.',
      link: '/docs/profiles',
    },
    {
      title: 'Tools',
      details: 'The validator, the state command and a GitHub Action.',
      link: '/README#validate-a-run-file',
    },
  ],
}
