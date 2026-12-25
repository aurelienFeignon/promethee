import { describe, expect, it } from 'vitest'
import {
  agentMessageInputSchema,
  allowedAssistantLink,
  isAgentModel,
  maxAgentMessageLength,
} from './agent'

describe('assistant links', () => {
  it.each([
    ['https://wiki.freecad.org/Sketcher_Workbench', true],
    ['https://freecad.org', true],
    ['https://openscad.org/documentation.html', true],
    ['https://docs.kicad.org/9.0/fr/', true],
    ['https://docs.arduino.cc/language-reference/', true],
    ['/paths/freecad', true],
    ['http://wiki.freecad.org/', false],
    ['https://freecad.org.evil.test/', false],
    ['https://evilfreecad.org/', false],
    ['https://user:pass@freecad.org/', false],
    ['javascript:alert(1)', false],
    ['data:text/html,<script>', false],
    ['//evil.test/path', false],
    ['/\\evil.test', false],
    ['/chemin avec espace', false],
    ['not a url', false],
  ])('%s is allowed: %s', (href, allowed) => {
    expect(allowedAssistantLink(href) !== null).toBe(allowed)
  })

  // Safari before 18 has no `URL.parse`: the check must not need it.
  it('reads a link without URL.parse', () => {
    const parse = Object.getOwnPropertyDescriptor(URL, 'parse')
    Reflect.deleteProperty(URL, 'parse')
    try {
      expect('parse' in URL).toBe(false)
      expect(allowedAssistantLink('https://wiki.freecad.org/Pad')).toBe(
        'https://wiki.freecad.org/Pad',
      )
      expect(allowedAssistantLink('not a url')).toBeNull()
    } finally {
      if (parse) Object.defineProperty(URL, 'parse', parse)
    }
  })
})

describe('agent contracts', () => {
  it('knows its models and bounds a message', () => {
    expect(isAgentModel('claude-sonnet-5-6')).toBe(true)
    expect(isAgentModel('claude-3')).toBe(false)
    expect(agentMessageInputSchema.safeParse({ content: '  ' }).success).toBe(
      false,
    )
    expect(
      agentMessageInputSchema.safeParse({
        content: 'a'.repeat(maxAgentMessageLength + 1),
      }).success,
    ).toBe(false)
  })
})
