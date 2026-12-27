import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkRun } from '../../src/check.ts'
import { fold } from '../../src/fold.ts'

const svg = readFileSync(new URL('../src/assets/hero.svg', import.meta.url), 'utf8')

/** The JSON value of each group of a class: its lines, trimmed and joined. */
const values = (name: string) =>
  [...svg.matchAll(new RegExp(`<g class="${name}">([\\s\\S]*?)</g>`, 'g'))].map((group) =>
    [...(group[1] as string).matchAll(/<text[^>]*>([^<]*)<\/text>/g)]
      .map((line) => (line[1] as string).trim())
      .join(''),
  )

const events = values('event')
const run = `${events.join('\n')}\n`
const states = values('state').map((json) => JSON.parse(json) as Record<string, unknown>)

/** The fields of `actual` that `shown` names; a list keeps its length. */
function excerpt(actual: unknown, shown: unknown): unknown {
  if (Array.isArray(shown) && Array.isArray(actual)) return actual.map((a, i) => excerpt(a, shown[i]))
  if (typeof shown !== 'object' || shown === null || typeof actual !== 'object' || actual === null)
    return actual
  return Object.fromEntries(
    Object.entries(shown).map(([k, v]) => [k, excerpt((actual as Record<string, unknown>)[k], v)]),
  )
}

describe('the picture of the hero', () => {
  it('shows events that are a valid run file', () => {
    expect(events.length).toBeGreaterThan(1)
    // the core schema per line and the rules across lines
    expect(checkRun(run)).toEqual([])
  })

  it('shows the state that fold gives for these events', () => {
    expect(states).toHaveLength(1)
    const last = JSON.parse(events.at(-1) as string) as { ts: string }
    expect(excerpt(fold(run, new Date(last.ts)), states[0])).toEqual(states[0])
  })

  it('has a text alternative', () => {
    expect(svg).toContain('role="img"')
    expect(svg).toMatch(/aria-label="[^"]{40,}"/)
  })
})
