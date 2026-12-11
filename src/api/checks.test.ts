import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  jsonResponse,
  makeHtmlCheck,
  makeLinkCheck,
  makeRspamdCheck,
  makeSpamCheck,
} from '@/test/fixtures'
import {
  getHtmlCheck,
  getLinkCheck,
  getRspamdCheck,
  getSaCheck,
} from './checks'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(body: unknown) {
  const fetchMock = vi.fn(async () => jsonResponse(body))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('checks API', () => {
  it('requests the HTML check for the encoded message id', async () => {
    const fetchMock = stubFetch(makeHtmlCheck())

    const result = await getHtmlCheck('msg 1')

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/message/msg%201/html-check',
      undefined,
    )
    expect(result.Total.Supported).toBe(50)
    expect(result.Warnings[0].Results[0].Support).toBe('yes')
  })

  it('passes follow as a link-check query parameter', async () => {
    const fetchMock = stubFetch(makeLinkCheck())

    await getLinkCheck('msg-1', true)
    await getLinkCheck('msg-1', false)

    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/v1/message/msg-1/link-check?follow=true',
      '/api/v1/message/msg-1/link-check?follow=false',
    ])
  })

  it('requests the SpamAssassin and Rspamd endpoints', async () => {
    const fetchMock = stubFetch(makeSpamCheck())
    await getSaCheck('msg-1')

    fetchMock.mockResolvedValueOnce(jsonResponse(makeRspamdCheck()))
    const rspamd = await getRspamdCheck('msg-1')

    expect(fetchMock.mock.calls.map(([input]) => String(input))).toEqual([
      '/api/v1/message/msg-1/sa-check',
      '/api/v1/message/msg-1/rspamd-check',
    ])
    expect(rspamd.Action).toBe('add header')
    expect(rspamd.Rules).toHaveLength(2)
  })

  it('forwards the abort signal to fetch', async () => {
    const fetchMock = stubFetch(makeHtmlCheck())
    const controller = new AbortController()

    await getHtmlCheck('msg-1', controller.signal)

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/message/msg-1/html-check',
      { signal: controller.signal },
    )
  })

  it('normalizes missing optional fields from the generated schema', async () => {
    const fetchMock = stubFetch({
      Platforms: undefined,
      Total: undefined,
      Warnings: [
        {
          Slug: 'html-body',
          Title: 'body',
          Results: [{ Platform: 'windows', Support: 'partial' }],
        },
      ],
    })

    const result = await getHtmlCheck('msg-1')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(result.Platforms).toEqual({})
    expect(result.Total).toEqual({
      Nodes: 0,
      Partial: 0,
      Supported: 0,
      Tests: 0,
      Unsupported: 0,
    })
    expect(result.Warnings[0]).toMatchObject({
      Category: '',
      Score: { Found: 0, Partial: 0, Supported: 0, Unsupported: 0 },
      Results: [
        {
          Family: '',
          Name: '',
          NoteNumber: '',
          Platform: 'windows',
          Support: 'partial',
          Version: '',
        },
      ],
    })
  })
})
