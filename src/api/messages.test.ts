import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse } from '@/test/fixtures'
import { getMessage } from './messages'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getMessage attachment checksums', () => {
  it('normalizes MD5, SHA1 and SHA256 from the detail payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({
          ID: 'msg-1',
          Attachments: [
            {
              PartID: '2',
              FileName: 'foto.png',
              ContentType: 'image/png',
              Size: 128,
              Checksums: { MD5: 'md5-value', SHA1: 'sha1-value', SHA256: 'sha256-value' },
            },
            {
              PartID: '3',
              FileName: 'nota.txt',
              ContentType: 'text/plain',
              Size: 12,
            },
          ],
        }),
      ),
    )

    const detail = await getMessage('msg-1')

    expect(detail.Attachments[0].Checksums).toEqual({
      MD5: 'md5-value',
      SHA1: 'sha1-value',
      SHA256: 'sha256-value',
    })
    expect(detail.Attachments[1].Checksums).toEqual({ MD5: '', SHA1: '', SHA256: '' })
  })
})
