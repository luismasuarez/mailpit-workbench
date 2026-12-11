import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse } from '@/test/fixtures'
import { deleteTag, getTags, renameTag, setMessageTags } from './tags'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('tags API', () => {
  it('returns the tag catalog from /api/v1/tags', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(['wb.project.alfa', 'bug']),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(getTags()).resolves.toEqual(['wb.project.alfa', 'bug'])
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/tags', undefined)
  })

  it('replaces the full tag list with PUT /api/v1/tags', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    await setMessageTags(
      ['msg-1', 'msg-2'],
      ['wb.project.beta', 'bug', 'checkout'],
    )

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/tags', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        IDs: ['msg-1', 'msg-2'],
        Tags: ['wb.project.beta', 'bug', 'checkout'],
      }),
    })
  })

  it('renames a tag with an encoded path and body, ready for global settings', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('ok'))
    vi.stubGlobal('fetch', fetchMock)

    await renameTag('wb.project.alfa beta', 'nuevo')

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/tags/wb.project.alfa%20beta',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ Name: 'nuevo' }),
      },
    )
  })

  it('deletes a tag with an encoded path', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(''))
    vi.stubGlobal('fetch', fetchMock)

    await deleteTag('tag/con/slash')

    expect(fetchMock).toHaveBeenCalledWith('/api/v1/tags/tag%2Fcon%2Fslash', {
      method: 'DELETE',
    })
  })
})
