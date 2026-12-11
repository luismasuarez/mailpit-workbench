import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { keys } from '@/api/keys'
import type { MailpitListResponse } from '@/api/types'
import { headersFixture, jsonResponse, makeDetail, makeInfo, makeList, makeSummary } from '@/test/fixtures'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
import { useSetMessageTags } from './useSetMessageTags'

afterEach(() => {
  vi.unstubAllGlobals()
})

const scope = { tag: null, q: '', timeZone: 'UTC' }
const listKey = keys.messages(scope)
const detailKey = keys.message('msg-1')

function seedCaches(queryClient: ReturnType<typeof createTestQueryClient>) {
  queryClient.setQueryData(
    listKey,
    makeList({
      messages: [
        makeSummary({ ID: 'msg-1', Tags: ['wb.project.alfa', 'bug'] }),
      ],
    }),
  )
  queryClient.setQueryData(detailKey, {
    message: makeDetail({ ID: 'msg-1', Tags: ['wb.project.alfa', 'bug'] }),
    headers: headersFixture,
  })
  queryClient.setQueryData(keys.info, makeInfo({ Tags: { 'wb.project.alfa': 1 } }))
}

describe('useSetMessageTags', () => {
  it('replaces the tag list optimistically in lists and detail, then invalidates', async () => {
    let resolveRequest: (response: Response) => void = () => {}
    let firstRequest = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (firstRequest) {
          firstRequest = false
          return await new Promise<Response>((resolve) => {
            resolveRequest = resolve
          })
        }
        const url = String(input)
        if (url.includes('/api/v1/info')) {
          return jsonResponse(
            makeInfo({ Tags: { 'wb.project.beta': 1, bug: 1 } }),
          )
        }
        if (url.includes('/api/v1/messages')) {
          return jsonResponse(
            makeList({
              messages: [
                makeSummary({
                  ID: 'msg-1',
                  Tags: ['wb.project.beta', 'bug'],
                }),
              ],
            }),
          )
        }
        return new Response('', { status: 200 })
      }),
    )

    const queryClient = createTestQueryClient({ gcTime: Infinity })
    seedCaches(queryClient)
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const { result } = renderHook(() => useSetMessageTags(), {
      wrapper: createTestWrapper({ queryClient }),
    })

    act(() => {
      result.current.mutate({
        ids: ['msg-1'],
        tags: ['wb.project.beta', 'bug', 'checkout'],
      })
    })

    await waitFor(() => {
      const list = queryClient.getQueryData<MailpitListResponse>(listKey)
      expect(list?.messages[0].Tags).toEqual([
        'wb.project.beta',
        'bug',
        'checkout',
      ])
      expect(
        queryClient.getQueryData<{ message: { Tags: string[] } }>(detailKey)
          ?.message.Tags,
      ).toEqual(['wb.project.beta', 'bug', 'checkout'])
    })

    act(() => {
      resolveRequest(new Response('ok'))
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    await waitFor(() => {
      const calls = invalidateSpy.mock.calls.map(([options]) => options?.queryKey)
      expect(calls).toContainEqual(keys.info)
      expect(calls).toContainEqual(keys.allMessages)
      expect(calls).toContainEqual(keys.message('msg-1'))
    })
  })

  it('rolls back every cache when the replacement fails', async () => {
    let rejectRequest: (reason?: unknown) => void = () => {}
    let firstRequest = true
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (firstRequest) {
          firstRequest = false
          return await new Promise<Response>((_resolve, reject) => {
            rejectRequest = reject
          })
        }
        const url = String(input)
        if (url.includes('/api/v1/info')) return jsonResponse(makeInfo())
        if (url.includes('/api/v1/messages')) return jsonResponse(makeList())
        return new Response('', { status: 200 })
      }),
    )

    const queryClient = createTestQueryClient({ gcTime: Infinity })
    seedCaches(queryClient)
    const { result } = renderHook(() => useSetMessageTags(), {
      wrapper: createTestWrapper({ queryClient }),
    })

    act(() => {
      result.current.mutate({
        ids: ['msg-1'],
        tags: ['wb.project.beta'],
      })
    })

    await waitFor(() => {
      const list = queryClient.getQueryData<MailpitListResponse>(listKey)
      expect(list?.messages[0].Tags).toEqual(['wb.project.beta'])
    })

    act(() => {
      rejectRequest(new Error('No se pudo guardar.'))
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(
      queryClient.getQueryData<MailpitListResponse>(listKey)?.messages[0].Tags,
    ).toEqual(['wb.project.alfa', 'bug'])
    expect(
      queryClient.getQueryData<{ message: { Tags: string[] } }>(detailKey)
        ?.message.Tags,
    ).toEqual(['wb.project.alfa', 'bug'])
  })
})
