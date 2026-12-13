import { describe, expect, it } from 'vitest'
import { createTranslator } from '@/lib/i18n/translate'
import { makeHtmlCheck, makeLinkCheck } from '@/test/fixtures'
import {
  computeHtmlScore,
  formatPercent,
  formatSpamScore,
  formatSpamValue,
  linkVerdict,
  platformOptions,
  sortRulesByContribution,
  spamScale,
} from './checks'

describe('computeHtmlScore', () => {
  it('uses the API total when every platform is active', () => {
    const check = makeHtmlCheck()
    const score = computeHtmlScore(check, new Set(['windows', 'macos']))

    expect(score).toEqual({
      supported: 50,
      partial: 25,
      unsupported: 25,
      results: 2,
      computed: false,
    })
  })

  it('recalculates percentages from the results of the active platforms', () => {
    const check = makeHtmlCheck()
    const onlyWindows = computeHtmlScore(check, new Set(['windows']))
    const onlyMacos = computeHtmlScore(check, new Set(['macos']))

    expect(onlyWindows).toEqual({
      supported: 100,
      partial: 0,
      unsupported: 0,
      results: 1,
      computed: true,
    })
    expect(onlyMacos).toEqual({
      supported: 0,
      partial: 0,
      unsupported: 100,
      results: 1,
      computed: true,
    })
  })

  it('weights warnings by their Found count', () => {
    const check = makeHtmlCheck({
      Warnings: [
        {
          ...makeHtmlCheck().Warnings[0],
          Score: { Found: 3, Supported: 0, Partial: 0, Unsupported: 100 },
          Results: [
            {
              Name: 'A',
              Platform: 'windows',
              Family: 'a',
              Version: '1',
              Support: 'no',
              NoteNumber: '',
            },
          ],
        },
        {
          ...makeHtmlCheck().Warnings[0],
          Slug: 'css-display',
          Score: { Found: 1, Supported: 100, Partial: 0, Unsupported: 0 },
          Results: [
            {
              Name: 'B',
              Platform: 'windows',
              Family: 'b',
              Version: '1',
              Support: 'yes',
              NoteNumber: '',
            },
          ],
        },
      ],
    })

    const score = computeHtmlScore(check, new Set(['windows']))

    expect(score.supported).toBe(25)
    expect(score.unsupported).toBe(75)
    expect(score.results).toBe(2)
  })
})

describe('platformOptions', () => {
  it('orders known platforms and keeps unknown keys', () => {
    expect(
      platformOptions({ macos: [], windows: [], zeta: [] }).map(
        (option) => option.label,
      ),
    ).toEqual(['Windows', 'macOS', 'zeta'])
  })

  it('localizes only the webmail platform labels', () => {
    const platforms = {
      'desktop-webmail': [],
      'mobile-webmail': [],
      macos: [],
    }

    expect(platformOptions(platforms, 'es').map((option) => option.label)).toEqual(
      ['macOS', 'Webmail de escritorio', 'Webmail móvil'],
    )
    expect(platformOptions(platforms, 'en').map((option) => option.label)).toEqual(
      ['macOS', 'Desktop webmail', 'Mobile webmail'],
    )
  })
})

describe('formatPercent', () => {
  it('uses the locale decimal separator and suffix', () => {
    expect(formatPercent(50)).toBe('50,0 %')
    expect(formatPercent(50, 'es')).toBe('50,0 %')
    expect(formatPercent(50, 'en')).toBe('50.0%')
    expect(formatPercent(Number.NaN, 'en')).toBe('0.0%')
  })
})

describe('spam formatters', () => {
  it('localizes values and keeps the sign for contributions', () => {
    expect(formatSpamValue(7.2)).toBe('7,2')
    expect(formatSpamValue(7.2, 'en')).toBe('7.2')
    expect(formatSpamScore(-1, 'es')).toBe('-1,0')
    expect(formatSpamScore(-1, 'en')).toBe('-1.0')
    expect(formatSpamScore(1.2, 'en')).toBe('+1.2')
    expect(formatSpamScore(0, 'en')).toBe('0.0')
  })
})

describe('linkVerdict', () => {
  it('maps HTTP codes and timeouts to their status vocabulary', () => {
    const links = makeLinkCheck().Links

    expect(linkVerdict(links[0])).toMatchObject({ kind: 'pass', label: 'PASS' })
    expect(linkVerdict(links[1])).toMatchObject({ kind: 'info', label: 'INFO' })
    expect(linkVerdict(links[2])).toMatchObject({ kind: 'fail', label: 'FAIL' })
    expect(linkVerdict(links[3])).toMatchObject({
      kind: 'warning',
      label: 'WARNING',
    })
  })

  it('keeps the Spanish fallback without a translator', () => {
    const emptyStatus = makeLinkCheck({
      Links: [
        { URL: 'https://ok.test/', StatusCode: 200, Status: '' },
        { URL: 'https://redirect.test/', StatusCode: 301, Status: '' },
        { URL: 'https://missing.test/', StatusCode: 404, Status: '' },
        { URL: 'https://slow.test/', StatusCode: 0, Status: 'timeout' },
        { URL: 'https://offline.test/', StatusCode: 0, Status: '' },
      ],
    }).Links

    expect(emptyStatus.map((link) => linkVerdict(link).reason)).toEqual([
      'Correcto',
      'Redirección',
      'Error HTTP',
      'timeout',
      'Sin respuesta',
    ])
  })

  it('translates the fallback reasons when a translator is provided', () => {
    const emptyStatus = makeLinkCheck({
      Links: [
        { URL: 'https://ok.test/', StatusCode: 200, Status: '' },
        { URL: 'https://redirect.test/', StatusCode: 301, Status: '' },
        { URL: 'https://missing.test/', StatusCode: 404, Status: '' },
        { URL: 'https://slow.test/', StatusCode: 0, Status: 'timeout' },
        { URL: 'https://offline.test/', StatusCode: 0, Status: '' },
      ],
    }).Links
    const t = createTranslator('en')

    expect(emptyStatus.map((link) => linkVerdict(link, t).reason)).toEqual([
      'OK',
      'Redirect',
      'HTTP error',
      'timeout',
      'No response',
    ])
  })
})

describe('spam helpers', () => {
  it('orders rules by absolute contribution', () => {
    const rules = sortRulesByContribution([
      { Name: 'low', Score: 1.2 },
      { Name: 'strong', Score: 4.5 },
      { Name: 'negative', Score: -3 },
    ])

    expect(rules.map((rule) => rule.Name)).toEqual([
      'strong',
      'negative',
      'low',
    ])
  })

  it('scales the threshold bar to max(threshold × 2, score)', () => {
    expect(spamScale(7.2, 5)).toEqual({
      max: 10,
      scorePercent: 72,
      thresholdPercent: 50,
    })
    expect(spamScale(12, 5)).toEqual({
      max: 12,
      scorePercent: 100,
      thresholdPercent: 41.66666666666667,
    })
  })
})
