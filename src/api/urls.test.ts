import { describe, expect, it } from 'vitest'
import { attachmentThumbUrl, previewUrl } from './urls'

describe('previewUrl', () => {
  it('keeps remote images blocked by default', () => {
    expect(previewUrl('msg-1')).toBe('/view/msg-1.html?embed=1')
  })

  it('adds the explicit allowremote flag only when requested', () => {
    expect(previewUrl('msg-1', false)).toBe('/view/msg-1.html?embed=1')
    expect(previewUrl('msg-1', true)).toBe('/view/msg-1.html?embed=1&allowremote=1')
  })

  it('encodes the message id', () => {
    expect(previewUrl('a/b c', true)).toBe(
      '/view/a%2Fb%20c.html?embed=1&allowremote=1',
    )
  })
})

describe('attachmentThumbUrl', () => {
  it('points at the Mailpit thumbnail endpoint', () => {
    expect(attachmentThumbUrl('msg-1', '2')).toBe(
      '/api/v1/message/msg-1/part/2/thumb',
    )
    expect(attachmentThumbUrl('a/b', 'part 1')).toBe(
      '/api/v1/message/a%2Fb/part/part%201/thumb',
    )
  })
})
