import { describe, expect, it } from 'vitest'
import { canOfferBulkDelete } from './bulkDelete'

describe('canOfferBulkDelete', () => {
  it('hides the global delete when Mailpit asks to hide it', () => {
    expect(
      canOfferBulkDelete({
        hideDeleteAllButton: true,
        searchQuery: '',
        matchingCount: 4,
      }),
    ).toBe(false)
  })

  it('keeps a scoped delete available even when the global delete is hidden', () => {
    expect(
      canOfferBulkDelete({
        hideDeleteAllButton: true,
        searchQuery: 'tag:wb.project.alfa',
        matchingCount: 4,
      }),
    ).toBe(true)
  })

  it('keeps the global delete when the server allows it', () => {
    expect(
      canOfferBulkDelete({
        hideDeleteAllButton: false,
        searchQuery: '',
        matchingCount: 4,
      }),
    ).toBe(true)
  })

  it('hides the action when there are no matching messages', () => {
    expect(
      canOfferBulkDelete({
        hideDeleteAllButton: false,
        searchQuery: '',
        matchingCount: 0,
      }),
    ).toBe(false)
  })
})
