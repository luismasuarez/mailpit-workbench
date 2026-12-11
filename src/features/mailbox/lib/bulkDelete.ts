export interface BulkDeleteDecision {
  hideDeleteAllButton: boolean
  searchQuery: string
  matchingCount: number
}

/**
 * The mailbox menu has one bulk action that deletes the current scope. Without
 * a tag/search scope it deletes the whole mailbox, so Mailpit's
 * `HideDeleteAllButton` hides only that global case. Per-message delete is a
 * separate action and is unaffected by this gate.
 */
export function canOfferBulkDelete({
  hideDeleteAllButton,
  searchQuery,
  matchingCount,
}: BulkDeleteDecision): boolean {
  if (matchingCount === 0) return false
  return searchQuery.trim().length > 0 || !hideDeleteAllButton
}
