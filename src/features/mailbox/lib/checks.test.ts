import { describe, expect, it } from 'vitest'
import { makeHtmlCheck, makeLinkCheck } from '@/test/fixtures'
import {
  computeHtmlScore,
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
